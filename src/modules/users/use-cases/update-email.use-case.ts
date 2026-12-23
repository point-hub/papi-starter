import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import type { AfterCommit } from '@/database/transaction';
import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import type { IEmailService } from '@/modules/_shared/services/email.service';
import type { ISchemaValidationService } from '@/modules/_shared/services/schema-validation.service';
import type { IUniqueValidationService } from '@/modules/_shared/services/unique-validation.service';
import type { IUserAgent } from '@/modules/_shared/types/user-agent.type';
import { logger } from '@/modules/_shared/utils/logger.utils';
import type { IAblyService } from '@/modules/ably/services/ably.service';
import { AUDIT_LOGS_MODULE } from '@/modules/audit-logs/constants';
import type { IAuditLogService } from '@/modules/audit-logs/services/audit-log.service';

import { USERS_MODULE } from '../constants';
import type { IAuthUser } from '../entities/entity';
import type { IRetrieveRepository } from '../repositories/retrieve.repository';
import type { IRetrieveRawRepository } from '../repositories/retrieve-raw.repository';
import type { IUpdateEmailRepository } from '../repositories/update-email.repository';
import { updateEmailRules } from '../rules/update-email.rules';
import type { IEmailVerificationService } from '../services/email-verification.service';

export interface IInput {
  ip: string
  authUser: IAuthUser | null
  requestId: string
  userAgent: IUserAgent
  filter: {
    _id: string
  }
  data: {
    email: string
  }
}

export interface IDeps {
  afterCommit: AfterCommit
  retrieveRepository: IRetrieveRepository
  retrieveRawRepository: IRetrieveRawRepository
  updateEmailRepository: IUpdateEmailRepository
  ablyService: IAblyService
  auditLogService: IAuditLogService
  emailService: IEmailService
  emailVerificationService: IEmailVerificationService
  uniqueValidationService: IUniqueValidationService
  schemaValidationService: ISchemaValidationService
}

export interface ISuccessData {
  matched_count: number
  modified_count: number
}

export class UpdateEmailUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Users',
      feature: 'UpdateEmail',
      layer: 'UseCase',
    });

    log.debug('Validating input against schema.');
    const validationErrors = this.deps.schemaValidationService.validate(input.data, updateEmailRules);
    if (validationErrors) {
      log.error('Schema validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: validationErrors });
    }

    log.debug('Verify that the user is logged in.');
    if (!input.authUser) {
      log.error('Unauthenticated request. User is not logged in.');
      return this.fail({ code: 401, message: ERROR_MESSAGES.UNAUTHENTICATED });
    }

    log.debug('Generate an email verification link and code.');
    const linkEmailVerification = this.deps.emailVerificationService.generate(true);

    log.debug('Validating unique email field.');
    const uniqueEmailErrors = await this.deps.uniqueValidationService.validate(
      USERS_MODULE.COLLECTION,
      { email: input.data.email },
    );
    if (uniqueEmailErrors) {
      log.error('Unique field validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: uniqueEmailErrors });
    }

    log.debug('Check if the record exists.');
    const existingRecord = await this.deps.retrieveRawRepository.handle(input.filter._id);
    if (!existingRecord) {
      log.error('Record not found.');
      return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    log.debug('Save to the database.');
    const response = await this.deps.updateEmailRepository.handle(input.filter._id, {
      email: input.data.email,
      is_verified: false,
      requested_at: new Date(),
      code: linkEmailVerification.code,
      url: linkEmailVerification.url,
    });

    log.debug('Check if the record exists.');
    const updatedRecord = await this.deps.retrieveRawRepository.handle(input.filter._id);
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
      entity_id: input.filter._id,
      entity_ref: existingRecord.username,
      actor_type: AUDIT_LOGS_MODULE.ACTOR_TYPE.USER,
      actor_id: input.authUser._id,
      actor_name: input.authUser.username,
      action: USERS_MODULE.ACTION.UPDATE_EMAIL,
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

    this.deps.afterCommit(async () => {
      log.debug('Send the email verification message to the user.');
      await this.deps.emailService.send({
        to: input.data.email as string,
        subject: 'Please verify your email address',
        template: 'modules/users/emails/new-email-verification.hbs',
        context: {
          code: linkEmailVerification.code,
          url: linkEmailVerification.url,
        },
      });
    });

    log.debug('Return a success response.');
    return this.success({
      matched_count: response.matched_count,
      modified_count: response.modified_count,
    });
  }
}
