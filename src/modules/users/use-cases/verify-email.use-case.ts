import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import type { AfterCommit } from '@/database/transaction';
import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import type { ISchemaValidationService } from '@/modules/_shared/services/schema-validation.service';
import type { UniqueValidationService } from '@/modules/_shared/services/unique-validation.service';
import type { IUserAgent } from '@/modules/_shared/types/user-agent.type';
import { logger } from '@/modules/_shared/utils/logger.utils';
import { AUDIT_LOGS_MODULE } from '@/modules/audit-logs/constants';
import type { IAuditLogService } from '@/modules/audit-logs/services/audit-log.service';

import { USERS_MODULE } from '../constants';
import type { IRetrieveRepository } from '../repositories/retrieve.repository';
import type { IRetrieveManyRepository } from '../repositories/retrieve-many.repository';
import type { IRetrieveRawRepository } from '../repositories/retrieve-raw.repository';
import type { UpdateRepository } from '../repositories/update.repository';
import type { IVerifyEmailRepository } from '../repositories/verify-email.repository';
import { verifyEmailRules } from '../rules/verify-email.rules';

export interface IInput {
  ip: string
  requestId: string
  userAgent: IUserAgent
  filter: {
    code: string
  }
}

export interface IDeps {
  afterCommit: AfterCommit
  verifyEmailRepository: IVerifyEmailRepository
  retrieveManyRepository: IRetrieveManyRepository
  retrieveRepository: IRetrieveRepository
  retrieveRawRepository: IRetrieveRawRepository
  updateRepository: UpdateRepository
  uniqueValidationService: UniqueValidationService
  auditLogService: IAuditLogService
  schemaValidationService: ISchemaValidationService
}

export interface ISuccessData {
  matched_count: number
  modified_count: number
}

export class VerifyEmailUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Users',
      feature: 'VerifyEmail',
      layer: 'UseCase',
    });

    log.debug('Validating input against schema.');
    const validationErrors = this.deps.schemaValidationService.validate(input.filter, verifyEmailRules);
    if (validationErrors) {
      log.error('Schema validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: validationErrors });
    }

    log.debug('Validate that the verification code is valid and corresponds to an existing user.');
    const userResponse = await this.deps.retrieveManyRepository.handle({
      filter: { email_verifications: { code: input.filter.code } },
    });
    if (userResponse.data.length === 0) {
      log.error('Verification code is invalid or has expired.');
      return this.fail({
        code: 422,
        message: ERROR_MESSAGES.VERIFICATION_CODE_INVALID,
      });
    }

    log.debug('Validate that the email is already verified.');
    const entry = userResponse.data[0]?.email_verifications?.find(v => v.code === input.filter.code);
    if (!entry?.email) {
      log.error('Verification entry not found.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VERIFICATION_CODE_INVALID });
    }
    if (entry.is_verified === true) {
      log.error('Email is already verified');
      return this.fail({ code: 409, message: ERROR_MESSAGES.EMAIL_ALREADY_VERIFIED });
    }

    log.debug('Check if the record exists.');
    const existingRecord = await this.deps.retrieveRawRepository.handle(userResponse.data[0]._id);
    if (!existingRecord) {
      log.error('Record not found.');
      return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    // Only new updated email need to check the uniqueness because the email is inside an array
    if ((existingRecord.email_verifications?.length ?? 0) > 1) {
      log.debug('Validate email uniqueness across all users.');
      const uniqueEmailErrors = await this.deps.uniqueValidationService.validate(
        USERS_MODULE.COLLECTION,
        { email: entry.email },
      );
      if (uniqueEmailErrors) {
        log.error('Unique field validation failed.');
        return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: uniqueEmailErrors });
      }
    }

    log.debug("Mark the user's email as verified in the repository.");
    const response = await this.deps.verifyEmailRepository.handle(input.filter.code, {
      is_verified: true,
      verified_at: new Date(),
    });

    log.debug('Check if the record exists.');
    const updatedRecord = await this.deps.retrieveRawRepository.handle(userResponse.data[0]._id);
    if (!updatedRecord) {
      log.error('Record not found.');
      return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    log.debug('Update email.');
    await this.deps.updateRepository.handle(userResponse.data[0]._id, {
      email: entry.email,
      is_verified: true,
    });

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
      action: USERS_MODULE.ACTION.VERIFY_EMAIL,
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
