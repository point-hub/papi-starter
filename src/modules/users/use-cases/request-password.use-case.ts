import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import type { AfterCommit } from '@/database/transaction';
import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import type { IEmailService } from '@/modules/_shared/services/email.service';
import type { ISchemaValidationService } from '@/modules/_shared/services/schema-validation.service';
import type { IUserAgent } from '@/modules/_shared/types/user-agent.type';
import { logger } from '@/modules/_shared/utils/logger.utils';
import { AUDIT_LOGS_MODULE } from '@/modules/audit-logs/constants';
import type { IAuditLogService } from '@/modules/audit-logs/services/audit-log.service';

import { USERS_MODULE } from '../constants';
import { UpdateUserEntity } from '../entities/update.entity';
import type { IIdentityMatcherRepository } from '../repositories/identity-matcher.repository';
import type { IRetrieveRepository } from '../repositories/retrieve.repository';
import type { IRetrieveRawRepository } from '../repositories/retrieve-raw.repository';
import type { IUpdateRepository } from '../repositories/update.repository';
import { requestPasswordRules } from '../rules/request-password.rules';
import type { IResetPasswordService } from '../services/reset-password.service';

export interface IInput {
  ip: string
  requestId: string
  userAgent: IUserAgent
  data: {
    email: string
  }
}

export interface IDeps {
  afterCommit: AfterCommit
  identityMatcherRepository: IIdentityMatcherRepository
  retrieveRepository: IRetrieveRepository
  retrieveRawRepository: IRetrieveRawRepository
  updateRepository: IUpdateRepository
  auditLogService: IAuditLogService
  resetPasswordService: IResetPasswordService
  schemaValidationService: ISchemaValidationService
  emailService: IEmailService
}

export class RequestPasswordUseCase extends BaseUseCase<IInput, IDeps, void> {
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<void> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Users',
      feature: 'Create',
      layer: 'UseCase',
    });

    log.debug('Validating input against schema.');
    const validationErrors = this.deps.schemaValidationService.validate(input.data, requestPasswordRules);
    if (validationErrors) {
      log.error('Schema validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: validationErrors });
    }

    log.debug('Generate a secure reset password link.');
    const linkResetPassword = this.deps.resetPasswordService.generate();

    log.debug('Normalize data.');
    const userUpdateEntity = new UpdateUserEntity({
      email: input.data.email,
      request_password: {
        requested_at: new Date(),
        code: linkResetPassword.code,
        url: linkResetPassword.url,
      },
    });

    log.debug('Check whether the user exists in the system.');
    const users = await this.deps.identityMatcherRepository.handle(userUpdateEntity.data.email as string);
    if (!users || users.data.length === 0) {
      log.error('Invalid email address.');
      return this.fail({ code: 422, message: 'Invalid email address.', errors: { email: ['Email is invalid'] } });
    }

    log.debug('Check if the record exists.');
    const existingRecord = await this.deps.retrieveRawRepository.handle(users.data[0]._id);
    if (!existingRecord) {
      log.error('Record not found.');
      return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    log.debug('Update the user record.');
    await this.deps.updateRepository.handle(users.data[0]._id, userUpdateEntity.data);

    log.debug('Check if the record exists.');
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
      action: USERS_MODULE.ACTION.FORGOT_PASSWORD,
      module: USERS_MODULE.NAME,
      system_reason: 'update data',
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

    log.debug('Send a reset password email to the user.');
    await this.deps.emailService.send({
      to: userUpdateEntity.data.email as string,
      subject: 'Request reset password',
      template: 'modules/users/emails/request-password.hbs',
      context: {
        username: users.data[0].username,
        code: linkResetPassword.code,
        url: linkResetPassword.url,
      },
    });

    log.debug('Return a success response.');
    return this.success();
  }
}
