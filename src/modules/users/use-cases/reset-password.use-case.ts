import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import type { AfterCommit } from '@/database/transaction';
import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import type { ISchemaValidationService } from '@/modules/_shared/services/schema-validation.service';
import type { IUserAgent } from '@/modules/_shared/types/user-agent.type';
import { logger } from '@/modules/_shared/utils/logger.utils';
import { AUDIT_LOGS_MODULE } from '@/modules/audit-logs/constants';
import type { IAuditLogService } from '@/modules/audit-logs/services/audit-log.service';

import { USERS_MODULE } from '../constants';
import { UpdateUserEntity } from '../entities/update.entity';
import type { IResetPasswordRepository } from '../repositories/reset-password.repository';
import type { IRetrieveRepository } from '../repositories/retrieve.repository';
import type { IRetrieveManyRepository } from '../repositories/retrieve-many.repository';
import type { IRetrieveRawRepository } from '../repositories/retrieve-raw.repository';
import { resetPasswordRules } from '../rules/reset-password.rules';
import type { IPasswordService } from '../services/password.service';

export interface IInput {
  requestId: string
  userAgent: IUserAgent
  ip: string
  filter: {
    code: string
  }
  data: {
    password: string
  }
}

export interface IDeps {
  afterCommit: AfterCommit
  retrieveManyRepository: IRetrieveManyRepository
  retrieveRepository: IRetrieveRepository
  retrieveRawRepository: IRetrieveRawRepository
  resetPasswordRepository: IResetPasswordRepository
  auditLogService: IAuditLogService
  passwordService: IPasswordService
  schemaValidationService: ISchemaValidationService
}

export interface ISuccessData {
  matched_count: number
  modified_count: number
}

export class ResetPasswordUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Users',
      feature: 'ResetPassword',
      layer: 'UseCase',
    });

    log.debug('Validating input against schema.');
    const validationErrors = this.deps.schemaValidationService.validate({
      code: input.filter.code,
      password: input.data.password,
    }, resetPasswordRules);
    if (validationErrors) {
      log.error('Schema validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: validationErrors });
    }

    log.debug('Check whether the request password code exists in the system.');
    const users = await this.deps.retrieveManyRepository.handle({
      filter: { 'request_password.code': input.filter.code },
    });
    if (users.data.length === 0) {
      log.error('Invalid code.');
      return this.fail({ code: 400, message: 'Reset password code is invalid' });
    }

    log.debug('Check if the record exists.');
    const existingRecord = await this.deps.retrieveRawRepository.handle(users.data[0]._id);
    if (!existingRecord) {
      log.error('Record not found.');
      return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    log.debug('Hash the new password securely.');
    const hashedPassword = await this.deps.passwordService.hash(input.data.password as string);

    log.debug('Normalize data.');
    const userUpdateEntity = new UpdateUserEntity({
      password: hashedPassword,
      request_password: null,
    });

    log.debug('Save the data to the database.');
    const response = await this.deps.resetPasswordRepository.handle(users.data[0]._id, userUpdateEntity.data);

    log.debug('Check if the updated record exists.');
    const updatedRecord = await this.deps.retrieveRawRepository.handle(users.data[0]._id);
    if (!updatedRecord) {
      log.error('Record not found.');
      return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    log.debug('Rejecting update when no fields have changed.');
    const changes = this.deps.auditLogService.buildChanges(
      existingRecord,
      updatedRecord,
      { redactFields: USERS_MODULE.REDACT_FIELDS },
    );
    if (changes.summary.fields?.length === 0) {
      log.error('No fields have changed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.NO_CHANGES });
    }

    log.debug('Create an audit log entry for this operation.');
    const dataLog = {
      operation_id: this.deps.auditLogService.generateOperationId(),
      entity_type: USERS_MODULE.COLLECTION,
      entity_id: existingRecord._id!,
      entity_ref: existingRecord.username!,
      actor_type: AUDIT_LOGS_MODULE.ACTOR_TYPE.ANONYMOUS,
      action: USERS_MODULE.ACTION.RESET_PASSWORD,
      module: USERS_MODULE.NAME,
      changes: changes,
      metadata: {
        ip: input.ip,
        device: input.userAgent.device,
        browser: input.userAgent.browser,
        os: input.userAgent.os,
      },
      created_at: new Date(),
    };
    await this.deps.auditLogService.log(dataLog);

    log.debug('Return a success response.');
    return this.success({
      matched_count: response.matched_count,
      modified_count: response.modified_count,
    });
  }
}
