import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import type { AfterCommit } from '@/database/transaction';
import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import type { IEmailService } from '@/modules/_shared/services/email.service';
import type { ISchemaValidationService } from '@/modules/_shared/services/schema-validation.service';
import type { IUniqueValidationService } from '@/modules/_shared/services/unique-validation.service';
import type { IUserAgent } from '@/modules/_shared/types/user-agent.type';
import { logger } from '@/modules/_shared/utils/logger.utils';
import { AUDIT_LOGS_MODULE } from '@/modules/audit-logs/constants';
import type { IAuditLogService } from '@/modules/audit-logs/services/audit-log.service';
import type { IRetrieveManyRepository as IRoleRetrieveManyRepository } from '@/modules/roles/repositories/retrieve-many.repository';

import { USERS_MODULE } from '../constants';
import { CreateUserEntity } from '../entities/create.entity';
import type { IRetrieveRepository } from '../repositories/retrieve.repository';
import type { ISignupRepository } from '../repositories/signup.repository';
import { signupRules } from '../rules/signup.rules';
import type { IEmailVerificationService } from '../services/email-verification.service';
import type { IPasswordService } from '../services/password.service';

export interface IInput {
  ip: string
  requestId: string
  userAgent: IUserAgent
  data: {
    name: string
    username: string
    email: string
    password: string
  }
}

export interface IDeps {
  afterCommit: AfterCommit
  signupRepository: ISignupRepository
  retrieveRepository: IRetrieveRepository
  roleRetrieveManyRepository: IRoleRetrieveManyRepository
  auditLogService: IAuditLogService
  uniqueValidationService: IUniqueValidationService
  emailService: IEmailService
  emailVerificationService: IEmailVerificationService
  passwordService: IPasswordService
  schemaValidationService: ISchemaValidationService
}

export interface ISuccessData {
  inserted_id: string
  user: {
    _id: string
    name: string
    username: string
    email: string
  }
}

export class SignupUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Users',
      feature: 'Signup',
      layer: 'UseCase',
    });

    log.debug('Validating input against schema.');
    const validationErrors = this.deps.schemaValidationService.validate(input.data, signupRules);
    if (validationErrors) {
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: validationErrors });
    }

    log.debug('Generate an email verification link and code.');
    const linkEmailVerification = this.deps.emailVerificationService.generate();

    log.debug('Get roles data.');
    const responseRoles = await this.deps.roleRetrieveManyRepository.handle({});
    if (!responseRoles) {
      log.error('Record not found.');
      if (!responseRoles) return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    log.debug('Normalize data.');
    const userEntity = new CreateUserEntity({
      role_id: responseRoles.data[0]._id, // default role
      name: input.data.name,
      username: input.data.username,
      email: input.data.email,
      password: input.data.password ? await this.deps.passwordService.hash(input.data.password) : '',
      is_verified: false,
      email_verifications: [
        {
          email: input.data.email,
          requested_at: new Date(),
          code: linkEmailVerification.code,
          url: linkEmailVerification.url,
          is_verified: false,
        },
      ],
      is_archived: false,
      created_at: new Date(),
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
      { username: userEntity.data.username },
    );
    if (uniqueUsernameErrors) {
      log.error('Unique field validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: uniqueUsernameErrors });
    }

    log.debug('Validating unique email field.');
    const uniqueEmailErrors = await this.deps.uniqueValidationService.validate(
      USERS_MODULE.COLLECTION,
      { email: userEntity.data.email },
    );
    if (uniqueEmailErrors) {
      log.error('Unique field validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: uniqueEmailErrors });
    }

    log.debug('Save the data to the database.');
    const responseSignup = await this.deps.signupRepository.handle(userEntity.data);

    log.debug('Send the email verification message to the user.');
    this.deps.afterCommit(async () =>
      await this.deps.emailService.send(
        {
          to: userEntity.data.email as string,
          subject: 'Please verify your email address',
          template: 'modules/users/emails/email-verification.hbs',
          context: {
            code: linkEmailVerification.code,
            url: linkEmailVerification.url,
          },
        },
      ),
    );

    log.debug('Retrieve user data after insertion.');
    const updatedRecord = await this.deps.retrieveRepository.handle(responseSignup.inserted_id);
    if (!updatedRecord) {
      log.error('Record not found.');
      if (!updatedRecord) return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    log.debug('Rejecting update when no fields have changed.');
    const changes = this.deps.auditLogService.buildChanges(
      {},
      userEntity.data,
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
      entity_id: updatedRecord._id,
      entity_ref: `${input.data.username}`,
      actor_type: AUDIT_LOGS_MODULE.ACTOR_TYPE.ANONYMOUS,
      action: USERS_MODULE.ACTION.SIGNUP,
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
      inserted_id: responseSignup.inserted_id,
      user: {
        _id: responseSignup.inserted_id,
        name: updatedRecord.name,
        username: updatedRecord.username,
        email: updatedRecord.email,
      },
    });
  }
}
