import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import type { AfterCommit } from '@/database/transaction';
import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import type { IUserAgent } from '@/modules/_shared/types/user-agent.type';
import { hasAccess } from '@/modules/_shared/utils/authorization.utils';
import { logger } from '@/modules/_shared/utils/logger.utils';
import type { IAblyService } from '@/modules/ably/services/ably.service';
import { AUDIT_LOGS_MODULE } from '@/modules/audit-logs/constants';
import type { IAuditLogService } from '@/modules/audit-logs/services/audit-log.service';
import type { IAuthUser } from '@/modules/users/entities/entity';

import { ROLES_MODULE } from '../constants';
import { RoleEntity } from '../entities/entity';
import type { IRetrieveRepository } from '../repositories/retrieve.repository';
import type { IRetrieveRawRepository } from '../repositories/retrieve-raw.repository';
import type { IUpdateRepository } from '../repositories/update.repository';

export interface IInput {
  ip: string
  authUser: IAuthUser | null
  requestId: string
  userAgent: IUserAgent
  filter: {
    _id: string
  }
  data: {
    reason?: string
  }
}

export interface IDeps {
  afterCommit: AfterCommit
  updateRepository: IUpdateRepository
  retrieveRepository: IRetrieveRepository
  retrieveRawRepository: IRetrieveRawRepository
  ablyService: IAblyService
  auditLogService: IAuditLogService
}

export interface ISuccessData {
  matched_count: number
  modified_count: number
}

export class ArchiveUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Roles',
      feature: 'Archive',
      layer: 'UseCase',
    });

    log.debug('Verify that the user is logged in.');
    if (!input.authUser) {
      log.error('Unauthenticated request. User is not logged in.');
      return this.fail({ code: 401, message: ERROR_MESSAGES.UNAUTHENTICATED });
    }

    log.debug('Verify that the user has permission to perform this action.');
    if (!hasAccess(input.authUser.role?.permissions, 'roles:update')) {
      log.error('Forbidden request. User does not have permission "roles:update".');
      return this.fail({ code: 403, message: ERROR_MESSAGES.FORBIDDEN });
    }

    log.debug('Check if the record exists.');
    const existingRecord = await this.deps.retrieveRawRepository.handle(input.filter._id);
    if (!existingRecord) {
      log.error('Record not found.');
      return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    log.debug('Check if the record already archived.');
    if (existingRecord.is_archived) {
      log.debug('The record already archived.');
      return this.fail({ code: 409, message: ERROR_MESSAGES.CONFLICT });
    }

    log.debug('Normalizes data.');
    const roleEntity = new RoleEntity({
      is_archived: true,
      updated_at: new Date(),
      updated_by_id: input.authUser._id,
    });

    log.debug('Save the data to the database.');
    const response = await this.deps.updateRepository.handle(input.filter._id, roleEntity.data);

    log.debug('Check if the updated record exists.');
    const updatedRecord = await this.deps.retrieveRawRepository.handle(input.filter._id);
    if (!updatedRecord) {
      log.error('Record not found.');
      return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    log.debug('Create an audit log entry for this operation.');
    const changes = this.deps.auditLogService.buildChanges(
      existingRecord,
      updatedRecord,
      { redactFields: ROLES_MODULE.REDACT_FIELDS },
    );
    if (changes.summary.fields?.length === 0) {
      log.error('No fields have changed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.NO_CHANGES });
    }

    log.debug('Create an audit log entry for this operation.');
    const dataLog = {
      operation_id: this.deps.auditLogService.generateOperationId(),
      entity_type: ROLES_MODULE.COLLECTION,
      entity_id: input.filter._id,
      entity_ref: existingRecord.name!,
      actor_type: AUDIT_LOGS_MODULE.ACTOR_TYPE.USER,
      actor_id: input.authUser._id,
      actor_name: input.authUser.username,
      action: ROLES_MODULE.ACTION.ARCHIVE,
      module: ROLES_MODULE.NAME,
      user_reason: input.data?.reason,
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
        type: ROLES_MODULE.NAME,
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
