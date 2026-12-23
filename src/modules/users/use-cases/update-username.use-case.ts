import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import type { AfterCommit } from '@/database/transaction';
import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import type { ISchemaValidationService } from '@/modules/_shared/services/schema-validation.service';
import type { IUniqueValidationService } from '@/modules/_shared/services/unique-validation.service';
import type { IUserAgent } from '@/modules/_shared/types/user-agent.type';
import { logger } from '@/modules/_shared/utils/logger.utils';
import type { IAblyService } from '@/modules/ably/services/ably.service';
import { AUDIT_LOGS_MODULE } from '@/modules/audit-logs/constants';
import type { IAuditLogService } from '@/modules/audit-logs/services/audit-log.service';

import { USERS_MODULE } from '../constants';
import type { IAuthUser } from '../entities/entity';
import { UpdateUserEntity } from '../entities/update.entity';
import type { IRetrieveRepository } from '../repositories/retrieve.repository';
import type { IRetrieveRawRepository } from '../repositories/retrieve-raw.repository';
import type { IUpdateRepository } from '../repositories/update.repository';
import { updateUsernameRules } from '../rules/update-username.rules';

export interface IInput {
  ip: string
  authUser: IAuthUser | null
  requestId: string
  userAgent: IUserAgent
  filter: {
    _id: string
  }
  data: {
    username: string
  }
}

export interface IDeps {
  afterCommit: AfterCommit
  updateRepository: IUpdateRepository
  retrieveRepository: IRetrieveRepository
  retrieveRawRepository: IRetrieveRawRepository
  ablyService: IAblyService
  auditLogService: IAuditLogService
  uniqueValidationService: IUniqueValidationService
  schemaValidationService: ISchemaValidationService
}

export interface ISuccessData {
  matched_count: number
  modified_count: number
}

export class UpdateUsernameUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Users',
      feature: 'UpdateUsername',
      layer: 'UseCase',
    });

    log.debug('Validating input against schema.');
    const validationErrors = this.deps.schemaValidationService.validate(input.data, updateUsernameRules);
    if (validationErrors) {
      log.error('Schema validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: validationErrors });
    }

    log.debug('Verify that the user is logged in.');
    if (!input.authUser) {
      log.error('Unauthenticated request. User is not logged in.');
      return this.fail({ code: 401, message: ERROR_MESSAGES.UNAUTHENTICATED });
    }

    log.debug('Check if the record exists.');
    const existingRecord = await this.deps.retrieveRawRepository.handle(input.filter._id);
    if (!existingRecord) {
      log.error('Record not found.');
      return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    log.debug('Normalizes data.');
    const userUpdateEntity = new UpdateUserEntity({
      username: input.data.username,
    });

    log.debug('Validating unique username field.');
    const uniqueUsernameErrors = await this.deps.uniqueValidationService.validate(
      USERS_MODULE.COLLECTION,
      { username: userUpdateEntity.data.username },
      { except: { _id: input.filter._id } },
    );
    if (uniqueUsernameErrors) {
      log.error('Unique field validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: uniqueUsernameErrors });
    }

    log.debug('Update the user password to the database.');
    const response = await this.deps.updateRepository.handle(input.filter._id, userUpdateEntity.data);

    log.debug('Check if the record exists.');
    const updatedRecord = await this.deps.retrieveRawRepository.handle(input.filter._id);
    if (!updatedRecord) {
      log.error('Record not found.');
      return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    log.debug('Rejecting update when no fields have changed.');
    const changes = this.deps.auditLogService.buildChanges(
      existingRecord,
      this.deps.auditLogService.mergeDefined(existingRecord, userUpdateEntity.data),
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
      entity_id: input.filter._id,
      entity_ref: existingRecord.username!,
      actor_type: AUDIT_LOGS_MODULE.ACTOR_TYPE.USER,
      actor_id: input.authUser._id,
      actor_name: input.authUser.username,
      action: USERS_MODULE.ACTION.UPDATE_USERNAME,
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

    const actorId = input.authUser._id;
    this.deps.afterCommit(async () => {
      log.debug('Publish realtime notification event to the recipient’s channel.');
      this.deps.ablyService.publish(`notifications:${actorId}`, 'logs:new', {
        type: USERS_MODULE.NAME,
        actor_id: actorId,
        recipient_id: actorId,
        is_read: false,
        created_at: new Date(),
        entities: {
          roles: input.filter._id,
        },
        data: dataLog,
      });
    });

    log.debug('Return a success response.');
    return this.success({
      matched_count: response.matched_count,
      modified_count: response.modified_count,
    });
  }
}
