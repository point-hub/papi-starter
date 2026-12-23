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
import type { IRequestEmailVerificationRepository } from '../repositories/request-new-verification.repository';
import type { IRetrieveRepository } from '../repositories/retrieve.repository';
import type { IRetrieveManyRepository } from '../repositories/retrieve-many.repository';
import type { IRetrieveRawRepository } from '../repositories/retrieve-raw.repository';
import { requestEmailVerificationRules } from '../rules/request-email-verification.rules';
import type { IEmailVerificationService } from '../services/email-verification.service';

export interface IInput {
  ip: string
  requestId: string
  userAgent: IUserAgent
  filter: {
    email: string
  }
}

export interface IDeps {
  afterCommit: AfterCommit
  retrieveManyRepository: IRetrieveManyRepository
  retrieveRepository: IRetrieveRepository
  retrieveRawRepository: IRetrieveRawRepository
  requestEmailVerificationRepository: IRequestEmailVerificationRepository
  auditLogService: IAuditLogService
  emailService: IEmailService
  emailVerificationService: IEmailVerificationService
  schemaValidationService: ISchemaValidationService
}

export interface ISuccessData {
  matched_count: number
  modified_count: number
}

export class RequestEmailVerificationUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Users',
      feature: 'RequestEmailVerification',
      layer: 'UseCase',
    });

    log.debug('Validating input against schema.');
    const validationErrors = this.deps.schemaValidationService.validate(input.filter, requestEmailVerificationRules);
    if (validationErrors) {
      log.error('Schema validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: validationErrors });
    }

    log.debug('Retrieve the user by email.');
    const userResponse = await this.deps.retrieveManyRepository.handle({
      filter: { email_verifications: { email: input.filter.email } },
    });
    if (userResponse.data.length === 0) {
      log.error('Invalid email address.');
      return this.fail({ code: 422, message: 'Invalid email address.', errors: { email: ['Invalid email address.'] } });
    }

    log.debug('Validate that the email is already verified.');
    const entry = userResponse.data[0]?.email_verifications?.find(v => v.email === input.filter.email);
    if (entry?.is_verified === true) {
      log.error('Email is already verified.');
      return this.fail({
        code: 409,
        message: ERROR_MESSAGES.EMAIL_ALREADY_VERIFIED,
        errors: { email: [ERROR_MESSAGES.EMAIL_ALREADY_VERIFIED] },
      });
    }

    log.debug('Generate a new email verification link and code.');
    const linkEmailVerification = this.deps.emailVerificationService.generate();

    log.debug('Check if the record exists.');
    const existingRecord = await this.deps.retrieveRawRepository.handle(userResponse.data[0]._id);
    if (!existingRecord) {
      log.error('Record not found.');
      return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    log.debug('Update the users record with the verification data.');
    const response = await this.deps.requestEmailVerificationRepository.handle(userResponse.data[0]._id, {
      email: input.filter.email,
      requested_at: new Date(),
      code: linkEmailVerification.code,
      url: linkEmailVerification.url,
    });

    log.debug('Check if the updated record exists.');
    const updatedRecord = await this.deps.retrieveRawRepository.handle(userResponse.data[0]._id);
    if (!updatedRecord) {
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
      entity_ref: `${existingRecord.username}`,
      actor_type: AUDIT_LOGS_MODULE.ACTOR_TYPE.ANONYMOUS,
      action: USERS_MODULE.ACTION.SEND_EMAIL_VERIFICATION,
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

    log.debug('Send an email containing the verification link and code.');
    await this.deps.emailService.send(
      {
        to: userResponse.data[0].email as string,
        subject: 'Please verify your email address',
        template: 'modules/users/emails/email-verification.hbs',
        context: {
          url: linkEmailVerification.url,
          code: linkEmailVerification.code,
        },
      },
    );

    log.debug('Return a success response.');
    return this.success({
      matched_count: response.matched_count,
      modified_count: response.modified_count,
    });
  }
}
