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

import { EXAMPLES_MODULE } from '../constants';
import { UpdateExampleEntity } from '../entities/update.entity';
import type { IRetrieveRawRepository } from '../repositories/retrieve-raw.repository';
import type { IUpdateRepository } from '../repositories/update.repository';

/**
 * Defines the input required to restore an example record.
 */
export interface IInput {
  /** Client IP address. */
  ip: string

  /** Authenticated user performing the operation. */
  authUser: IAuthUser | null

  /** Unique identifier assigned to each incoming request. */
  requestId: string

  /** Information about the client's device, browser, and operating system. */
  userAgent: IUserAgent

  /** Criteria used to identify the example record. */
  filter: {
    /** MongoDB document ID. */
    _id: string
  }

  /** Additional data provided for the restore operation. */
  data: {
    /** Reason for restoring the record. */
    reason?: string
  }
}

/**
 * Defines the dependencies required by the restore use case.
 */
export interface IDeps {
  /** Callback for executing operations after a database transaction commits. */
  afterCommit: AfterCommit

  /** Repository for updating an example record. */
  updateRepository: IUpdateRepository

  /** Repository for retrieving a raw example record. */
  retrieveRawRepository: IRetrieveRawRepository

  /** Service for publishing realtime events. */
  ablyService: IAblyService

  /** Service for creating and managing audit log records. */
  auditLogService: IAuditLogService
}

/**
 * Represents the successful output of the restore operation.
 */
export interface ISuccessData {
  /** Number of records matched by the update operation. */
  matched_count: number

  /** Number of records modified by the update operation. */
  modified_count: number
}

/**
 * Use case for restoring an archived example record.
 */
export class RestoreUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  /**
   * Executes the restore operation.
   *
   * @param input - Input containing the record ID, authenticated user, and restore reason.
   * @returns The update result or a failure response.
   */
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Master Examples',
      feature: 'Restore',
      layer: 'UseCase',
    });

    log.debug('Verify that the user is logged in.');
    if (!input.authUser) {
      log.error('Unauthenticated request. User is not logged in.');
      return this.fail({ code: 401, message: ERROR_MESSAGES.UNAUTHENTICATED });
    }

    log.debug('Verify that the user has permission to perform this action.');
    if (!hasAccess(input.authUser.role?.permissions, 'examples:update')) {
      log.error('Forbidden request. User does not have permission "examples:update".');
      return this.fail({ code: 403, message: ERROR_MESSAGES.FORBIDDEN });
    }

    log.debug('Check if the record exists.');
    const existingRecord = await this.deps.retrieveRawRepository.handle(input.filter._id);
    if (!existingRecord) {
      log.error('Record not found.');
      return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    log.debug('Check if the record is not archived.');
    if (existingRecord.is_archived === false) {
      log.debug('The record is not archived.');
      return this.fail({ code: 409, message: ERROR_MESSAGES.CONFLICT });
    }

    log.debug('Normalizes data.');
    const exampleEntity = new UpdateExampleEntity({
      is_archived: false,
      updated_at: new Date(),
      updated_by_id: input.authUser._id,
    });

    log.debug('Save the data to the database.');
    const response = await this.deps.updateRepository.handle(input.filter._id, exampleEntity.data);

    log.debug('Check if the updated record exists.');
    const updatedRecord = await this.deps.retrieveRawRepository.handle(input.filter._id);
    if (!updatedRecord) {
      log.error('Record not found.');
      return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    log.debug('Rejecting update when no fields have changed.');
    const changes = this.deps.auditLogService.buildChanges(
      existingRecord,
      updatedRecord,
      { redactFields: EXAMPLES_MODULE.REDACT_FIELDS },
    );
    if (changes.summary.fields?.length === 0) {
      log.error('No fields have changed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.NO_CHANGES });
    }

    log.debug('Create an audit log entry for this operation.');
    const dataLog = {
      operation_id: this.deps.auditLogService.generateOperationId(),
      entity_type: EXAMPLES_MODULE.COLLECTION,
      entity_id: input.filter._id,
      entity_ref: existingRecord.code,
      actor_type: AUDIT_LOGS_MODULE.ACTOR_TYPE.USER,
      actor_id: input.authUser._id,
      actor_name: input.authUser.username,
      action: EXAMPLES_MODULE.ACTION.RESTORE,
      module: EXAMPLES_MODULE.NAME,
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
      log.debug('Publishing realtime notification event to the recipient channel.');
      this.deps.ablyService.publish(`notifications:${actorId}`, 'logs:new', {
        type: EXAMPLES_MODULE.NAME,
        actor_id: actorId,
        recipient_id: actorId,
        is_read: false,
        created_at: new Date(),
        entities: {
          [EXAMPLES_MODULE.COLLECTION]: input.filter._id,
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