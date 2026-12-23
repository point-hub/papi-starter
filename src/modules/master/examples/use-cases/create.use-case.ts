import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import type { AfterCommit } from '@/database/transaction';
import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import { type ISchemaValidationService } from '@/modules/_shared/services/schema-validation.service';
import type { IUniqueValidationService } from '@/modules/_shared/services/unique-validation.service';
import type { IUserAgent } from '@/modules/_shared/types/user-agent.type';
import { hasAccess } from '@/modules/_shared/utils/authorization.utils';
import { logger } from '@/modules/_shared/utils/logger.utils';
import type { IAblyService } from '@/modules/ably/services/ably.service';
import { AUDIT_LOGS_MODULE } from '@/modules/audit-logs/constants';
import type { IAuditLogService } from '@/modules/audit-logs/services/audit-log.service';
import type { ICodeGeneratorService } from '@/modules/counters/services/code-generator.service';
import type { IAuthUser } from '@/modules/users/entities/entity';

import { EXAMPLES_MODULE } from '../constants';
import { CreateExampleEntity } from '../entities/create.entity';
import type { ICreateRepository } from '../repositories/create.repository';
import { createRules } from '../rules/create.rules';

/**
 * Defines the input required to create an example record.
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

  /** Data required to create an example record. */
  data: {
    /** Example record code. */
    code: string

    /** Example record name. */
    name: string

    /** Age associated with the example record. */
    age: number

    /** Gender associated with the example record. */
    gender: string

    /** Additional notes or information. */
    notes: string

    /** First field of the composite unique constraint. */
    composite_unique_1: string

    /** Second field of the composite unique constraint. */
    composite_unique_2: string

    /** Optional field with a unique constraint. */
    optional_unique: string

    /** First field of an optional composite unique constraint. */
    optional_composite_unique_1: string

    /** Second field of an optional composite unique constraint. */
    optional_composite_unique_2: string

    /** First field used for composite uniqueness validation with error attribute remapping. */
    xxx_composite_unique_1: string

    /** Second field used for composite uniqueness validation with error attribute remapping. */
    xxx_composite_unique_2: string
  }
}

/**
 * Defines the dependencies required by the create use case.
 */
export interface IDeps {
  /** Callback for executing operations after a database transaction commits. */
  afterCommit: AfterCommit

  /** Repository for creating an example record. */
  createRepository: ICreateRepository

  /** Service for publishing realtime events. */
  ablyService: IAblyService

  /** Service for creating and managing audit log records. */
  auditLogService: IAuditLogService

  /** Service for generating and incrementing record codes. */
  codeGeneratorService: ICodeGeneratorService

  /** Service for validating unique field constraints. */
  uniqueValidationService: IUniqueValidationService

  /** Service for validating input against schema rules. */
  schemaValidationService: ISchemaValidationService
}

/**
 * Represents the successful output of the create operation.
 */
export interface ISuccessData {
  /** ID of the newly created record. */
  inserted_id: string
}

/**
 * Use case for creating an example record.
 */
export class CreateUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  /**
   * Executes the create operation.
   *
   * @param input - Input containing the example data and authenticated user.
   * @returns The created record ID or a failure response.
   */
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Master Examples',
      feature: 'Create',
      layer: 'UseCase',
    });

    log.debug('Verify that the user is logged in.');
    if (!input.authUser) {
      log.error('Unauthenticated request. User is not logged in.');
      return this.fail({ code: 401, message: ERROR_MESSAGES.UNAUTHENTICATED });
    }

    log.debug('Verify that the user has permission to perform this action.');
    if (!hasAccess(input.authUser.role?.permissions, 'examples:create')) {
      log.error('Forbidden request. User does not have permission "examples:update".');
      return this.fail({ code: 403, message: ERROR_MESSAGES.FORBIDDEN });
    }

    log.debug('Validating input against schema.');
    const validationErrors = this.deps.schemaValidationService.validate(input.data, createRules);
    if (validationErrors) {
      log.error('Schema validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: validationErrors });
    }

    log.debug('Normalizes data.');
    const exampleEntity = new CreateExampleEntity({
      code: input.data.code,
      name: input.data.name,
      age: input.data.age,
      gender: input.data.gender,
      notes: input.data.notes,
      composite_unique_1: input.data.composite_unique_1,
      composite_unique_2: input.data.composite_unique_2,
      optional_unique: input.data.optional_unique,
      optional_composite_unique_1: input.data.optional_composite_unique_1,
      optional_composite_unique_2: input.data.optional_composite_unique_2,
      xxx_composite_unique_1: input.data.xxx_composite_unique_1,
      xxx_composite_unique_2: input.data.xxx_composite_unique_2,
      is_archived: false,
      created_at: new Date(),
      created_by_id: input.authUser._id,
      updated_at: new Date(),
      updated_by_id: input.authUser._id,
    });

    log.debug('Validating unique code field.');
    const uniqueCodeErrors = await this.deps.uniqueValidationService.validate(EXAMPLES_MODULE.COLLECTION, { code: input.data.code });
    if (uniqueCodeErrors) {
      log.error('Unique field validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: uniqueCodeErrors });
    }

    log.debug('Validating unique name field.');
    const uniqueNameErrors = await this.deps.uniqueValidationService.validate(EXAMPLES_MODULE.COLLECTION, { name: input.data.name });
    if (uniqueNameErrors) {
      log.error('Unique field validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: uniqueNameErrors });
    }

    log.debug('Validating unique composite_unique_1 & composite_unique_2 fields.');
    const errors2 = await this.deps.uniqueValidationService.validate(EXAMPLES_MODULE.COLLECTION, {
      composite_unique_1: input.data.composite_unique_1,
      composite_unique_2: input.data.composite_unique_2,
    });
    if (errors2) {
      log.error('Unique field validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: errors2 });
    }

    log.debug('Validating unique optional_unique field.');
    const errors3 = await this.deps.uniqueValidationService.validate(
      EXAMPLES_MODULE.COLLECTION,
      { optional_unique: input.data.optional_unique },
      { ignoreUndefined: true },
    );
    if (errors3) {
      log.error('Unique field validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: errors3 });
    }

    log.debug('Validating unique optional_composite_unique_1 & optional_composite_unique_2 fields.');
    const errors4 = await this.deps.uniqueValidationService.validate(
      EXAMPLES_MODULE.COLLECTION,
      {
        optional_composite_unique_1: input.data.optional_composite_unique_1,
        optional_composite_unique_2: input.data.optional_composite_unique_2,
      },
      { ignoreUndefined: true },
    );
    if (errors4) {
      log.error('Unique field validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: errors4 });
    }

    log.debug('Validating unique xxx_composite_unique_1 & xxx_composite_unique_2 fields.');
    const errors5 = await this.deps.uniqueValidationService.validate(
      EXAMPLES_MODULE.COLLECTION,
      {
        xxx_composite_unique_1: input.data.xxx_composite_unique_1,
        xxx_composite_unique_2: input.data.xxx_composite_unique_2,
      },
      {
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
    const createResponse = await this.deps.createRepository.handle(exampleEntity.data);

    log.debug('Increment the code counter.');
    await this.deps.codeGeneratorService.increment(EXAMPLES_MODULE.COLLECTION);

    log.debug('Rejecting update when no fields have changed.');
    const changes = this.deps.auditLogService.buildChanges(
      {},
      exampleEntity.data,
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
      entity_id: createResponse.inserted_id,
      entity_ref: input.data.code,
      actor_type: AUDIT_LOGS_MODULE.ACTOR_TYPE.USER,
      actor_id: input.authUser._id,
      actor_name: input.authUser.username,
      action: EXAMPLES_MODULE.ACTION.CREATE,
      module: EXAMPLES_MODULE.NAME,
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
          [EXAMPLES_MODULE.COLLECTION]: createResponse.inserted_id,
        },
        data: dataLog,
      });
    });

    log.debug('Return a success response.');
    return this.success({
      inserted_id: createResponse.inserted_id,
    });
  }
}