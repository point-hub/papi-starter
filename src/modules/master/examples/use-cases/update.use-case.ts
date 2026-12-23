import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import type { AfterCommit } from '@/database/transaction';
import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import type { ISchemaValidationService } from '@/modules/_shared/services/schema-validation.service';
import type { IUniqueValidationService } from '@/modules/_shared/services/unique-validation.service';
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
import { updateRules } from '../rules/update.rules';

/**
 * Defines the input required to update an example record.
 */
export interface IInput {
  /** The IP address of the user making the request. */
  ip: string

  /** The authenticated user performing the update. */
  authUser: IAuthUser | null

  /** Unique identifier assigned to each incoming request. */
  requestId: string

  /** Information about the user's device, browser, and operating system. */
  userAgent: IUserAgent

  /** Filter criteria used to identify the record. */
  filter: {
    /** The unique ID of the example record. */
    _id: string
  }

  /** Fields to update on the example record. */
  data: {
    /** The code of the example record. */
    code?: string

    /** The name of the example record. */
    name?: string

    /** The age associated with the example record. */
    age?: number

    /** The gender associated with the example record. */
    gender?: string

    /** Additional notes about the example record. */
    notes?: string

    /** First field in the composite unique constraint. */
    composite_unique_1?: string

    /** Second field in the composite unique constraint. */
    composite_unique_2?: string

    /** Optional field with a unique constraint. */
    optional_unique?: string

    /** First field in the optional composite unique constraint. */
    optional_composite_unique_1?: string

    /** Second field in the optional composite unique constraint. */
    optional_composite_unique_2?: string

    /** First field in the composite unique constraint with remapped validation errors. */
    xxx_composite_unique_1?: string

    /** Second field in the composite unique constraint with remapped validation errors. */
    xxx_composite_unique_2?: string

    /** Reason provided by the user for the update. */
    reason?: string

    /** Indicates whether the record is archived. */
    is_archived?: boolean
  }
}

/**
 * Defines the dependencies required by the update use case.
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

  /** Service for validating input against the schema rules. */
  schemaValidationService: ISchemaValidationService

  /** Service for checking unique field constraints. */
  uniqueValidationService: IUniqueValidationService
}

/**
 * Defines the successful response data returned by the use case.
 */
export interface ISuccessData {
  /** Number of records matched by the update operation. */
  matched_count: number

  /** Number of records modified by the update operation. */
  modified_count: number
}

/**
 * Use case for updating an existing example record.
 */
export class UpdateUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  /**
   * Validates and updates an example record.
   *
   * @param input - The authenticated user, record ID, update data, and request metadata.
   * @returns The update result or a failure response.
   */
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Master Examples',
      feature: 'Update',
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

    log.debug('Validating input against schema.');
    const validationErrors = this.deps.schemaValidationService.validate(input.data, updateRules);
    if (validationErrors) {
      log.error('Schema validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: validationErrors });
    }

    log.debug('Check if the record exists.');
    const existingRecord = await this.deps.retrieveRawRepository.handle(input.filter._id);
    if (!existingRecord) {
      log.error('Record not found.');
      return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    log.debug('Normalizes data.');
    const exampleEntity = new UpdateExampleEntity({
      code: input.data?.code,
      name: input.data?.name,
      age: input.data?.age,
      gender: input.data?.gender,
      notes: input.data?.notes,
      composite_unique_1: input.data?.composite_unique_1,
      composite_unique_2: input.data?.composite_unique_2,
      optional_unique: input.data?.optional_unique,
      optional_composite_unique_1: input.data?.optional_composite_unique_1,
      optional_composite_unique_2: input.data?.optional_composite_unique_2,
      xxx_composite_unique_1: input.data?.xxx_composite_unique_1,
      xxx_composite_unique_2: input.data?.xxx_composite_unique_2,
      is_archived: input.data?.is_archived,
      updated_at: new Date(),
      updated_by_id: input.authUser._id,
    });

    log.debug('Validating unique code field.');
    const uniqueCodeErrors = await this.deps.uniqueValidationService.validate(
      EXAMPLES_MODULE.COLLECTION,
      { code: input.data?.code },
      { except: { _id: input.filter._id } },
    );
    if (uniqueCodeErrors) {
      log.error('Unique field validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: uniqueCodeErrors });
    }

    log.debug('Validating unique name field.');
    const uniqueNameErrors = await this.deps.uniqueValidationService.validate(
      EXAMPLES_MODULE.COLLECTION,
      { name: input.data?.name },
      { except: { _id: input.filter._id } },
    );
    if (uniqueNameErrors) {
      log.error('Unique field validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: uniqueNameErrors });
    }

    log.debug('Validating unique composite_unique_1 & composite_unique_2 fields.');
    const errors2 = await this.deps.uniqueValidationService.validate(
      EXAMPLES_MODULE.COLLECTION,
      {
        composite_unique_1: input.data?.composite_unique_1,
        composite_unique_2: input.data?.composite_unique_2,
      },
      { except: { _id: input.filter._id } },
    );
    if (errors2) {
      log.error('Unique field validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: errors2 });
    }

    log.debug('Validating unique optional_unique field.');
    const errors3 = await this.deps.uniqueValidationService.validate(
      EXAMPLES_MODULE.COLLECTION,
      { optional_unique: input.data?.optional_unique },
      {
        except: { _id: input.filter._id },
        ignoreUndefined: true,
      },
    );
    if (errors3) {
      log.error('Unique field validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: errors3 });
    }

    log.debug('Validating unique optional_composite_unique_1 & optional_composite_unique_2 fields.');
    const errors4 = await this.deps.uniqueValidationService.validate(
      EXAMPLES_MODULE.COLLECTION,
      {
        optional_composite_unique_1: input.data?.optional_composite_unique_1,
        optional_composite_unique_2: input.data?.optional_composite_unique_2,
      },
      {
        except: { _id: input.filter._id },
        ignoreUndefined: true,
      },
    );
    if (errors4) {
      log.error('Unique field validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: errors4 });
    }

    log.debug('Validating unique xxx_composite_unique_1 & xxx_composite_unique_2 fields.');
    const errors5 = await this.deps.uniqueValidationService.validate(
      EXAMPLES_MODULE.COLLECTION,
      {
        xxx_composite_unique_1: input.data?.xxx_composite_unique_1,
        xxx_composite_unique_2: input.data?.xxx_composite_unique_2,
      },
      {
        except: { _id: input.filter._id },
        ignoreUndefined: true,
        replaceErrorAttribute: {
          xxx_composite_unique_1: 'composite_unique_1',
          xxx_composite_unique_2: 'composite_unique_2',
        },
      },
    );
    if (errors5) {
      log.error('Unique field validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: errors5 });
    }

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
      { redactFields: EXAMPLES_MODULE.REDACT_FIELDS });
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
      action: EXAMPLES_MODULE.ACTION.UPDATE,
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