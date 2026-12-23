import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import type { AfterCommit } from '@/database/transaction';
import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import type { IEmailService } from '@/modules/_shared/services/email.service';
import type { ISchemaValidationService } from '@/modules/_shared/services/schema-validation.service';
import type { IUniqueValidationService } from '@/modules/_shared/services/unique-validation.service';
import type { IUserAgent } from '@/modules/_shared/types/user-agent.type';
import { hasAccess } from '@/modules/_shared/utils/authorization.utils';
import { logger } from '@/modules/_shared/utils/logger.utils';
import type { IAblyService } from '@/modules/ably/services/ably.service';
import { AUDIT_LOGS_MODULE } from '@/modules/audit-logs/constants';
import type { IAuditLogService } from '@/modules/audit-logs/services/audit-log.service';
import type { IAuthUser } from '@/modules/users/entities/entity';

import { USERS_MODULE } from '../constants';
import { CreateUserEntity } from '../entities/create.entity';
import type { ICreateRepository } from '../repositories/create.repository';
import { createRules } from '../rules/create.rules';
import type { IEmailVerificationService } from '../services/email-verification.service';
import type { IPasswordService } from '../services/password.service';

export interface IInput {
  ip: string
  authUser: IAuthUser | null
  requestId: string
  userAgent: IUserAgent
  data: {
    username: string
    name: string
    email: string
    role_id: string
    notes: string
    password: string
    permissions: string[]
  }
}

export interface IDeps {
  afterCommit: AfterCommit
  createRepository: ICreateRepository
  ablyService: IAblyService
  auditLogService: IAuditLogService
  uniqueValidationService: IUniqueValidationService
  emailService: IEmailService
  emailVerificationService: IEmailVerificationService
  schemaValidationService: ISchemaValidationService
  passwordService: IPasswordService
}

export interface ISuccessData {
  inserted_id: string
}

export class CreateUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Users',
      feature: 'Create',
      layer: 'UseCase',
    });

    log.debug('Verify that the user is logged in.');
    if (!input.authUser) {
      log.error('Unauthenticated request. User is not logged in.');
      return this.fail({ code: 401, message: ERROR_MESSAGES.UNAUTHENTICATED });
    }

    log.debug('Verify that the user has permission to perform this action.');
    if (!hasAccess(input.authUser.role?.permissions, 'users:create')) {
      log.error('Forbidden request. User does not have permission "users:create".');
      return this.fail({ code: 403, message: ERROR_MESSAGES.FORBIDDEN });
    }

    log.debug('Validating input against schema.');
    const validationErrors = this.deps.schemaValidationService.validate(input.data, createRules);
    if (validationErrors) {
      log.error('Schema validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: validationErrors });
    }

    log.debug('Generate an email verification link and code.');
    const linkEmailVerification = this.deps.emailVerificationService.generate();

    log.debug('Normalizes data.');
    const createUserEntity = new CreateUserEntity({
      username: input.data.username,
      name: input.data.name,
      email: input.data.email,
      is_verified: false,
      notes: input.data.notes,
      password: await this.deps.passwordService.hash(input.data.password),
      role_id: input.data.role_id,
      email_verifications: [
        {
          email: input.data.email,
          is_verified: false,
          requested_at: new Date(),
          code: linkEmailVerification.code,
          url: linkEmailVerification.url,
        },
      ],
      is_archived: false,
      created_at: new Date(),
      created_by_id: input.authUser._id,
    });

    log.debug('Validating unique name field.');
    const uniqueNameErrors = await this.deps.uniqueValidationService.validate(USERS_MODULE.COLLECTION, { name: input.data.name });
    if (uniqueNameErrors) {
      log.error('Unique field validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: uniqueNameErrors });
    }

    log.debug('Validating unique username field.');
    const uniqueUsernameErrors = await this.deps.uniqueValidationService.validate(
      USERS_MODULE.COLLECTION,
      { username: createUserEntity.data.username },
    );
    if (uniqueUsernameErrors) {
      log.error('Unique field validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: uniqueUsernameErrors });
    }

    log.debug('Validating unique email field.');
    const uniqueEmailErrors = await this.deps.uniqueValidationService.validate(
      USERS_MODULE.COLLECTION,
      { email: createUserEntity.data.email },
    );
    if (uniqueEmailErrors) {
      log.error('Unique field validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: uniqueEmailErrors });
    }

    log.debug('Save the data to the database.');
    const createResponse = await this.deps.createRepository.handle(createUserEntity.data);

    log.debug('Send the email verification message to the user.');
    await this.deps.emailService.send(
      {
        to: createUserEntity.data.email as string,
        subject: 'Please verify your email address',
        template: 'modules/users/emails/email-verification.hbs',
        context: {
          code: linkEmailVerification.code,
          url: linkEmailVerification.url,
        },
      },
    );

    log.debug('Rejecting update when no fields have changed.');
    const changes = this.deps.auditLogService.buildChanges(
      {},
      createUserEntity.data,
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
      entity_id: createResponse.inserted_id,
      entity_ref: `${input.data.username}`,
      actor_type: AUDIT_LOGS_MODULE.ACTOR_TYPE.USER,
      actor_id: input.authUser._id,
      actor_name: input.authUser.username,
      action: USERS_MODULE.ACTION.CREATE,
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
          roles: createResponse.inserted_id,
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
