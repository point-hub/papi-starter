import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import type { ISchemaValidationService } from '@/modules/_shared/services/schema-validation.service';
import { logger } from '@/modules/_shared/utils/logger.utils';

import type { IAuthUser } from '../entities/entity';
import type { IIdentityMatcherRepository } from '../repositories/identity-matcher.repository';
import { verifyPasswordRules } from '../rules/verify-password.rules';
import type { IPasswordService } from '../services/password.service';

export interface IInput {
  authUser: IAuthUser | null
  requestId: string
  data: {
    password: string
  }
}

export interface IDeps {
  identityMatcherRepository: IIdentityMatcherRepository
  passwordService: Pick<IPasswordService, 'verify'>
  schemaValidationService: ISchemaValidationService
}

export class VerifyPasswordUseCase extends BaseUseCase<IInput, IDeps, boolean> {
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<boolean> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Users',
      feature: 'VerifyPassword',
      layer: 'UseCase',
    });

    log.debug('Validating input against schema.');
    const validationErrors = this.deps.schemaValidationService.validate(input.data, verifyPasswordRules);
    if (validationErrors) {
      log.error('Schema validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: validationErrors });
    }

    log.debug('Verify that the user is logged in.');
    if (!input.authUser) {
      log.error('Unauthenticated request. User is not logged in.');
      return this.fail({ code: 401, message: ERROR_MESSAGES.UNAUTHENTICATED });
    }

    log.debug('Retrieve the user record matching the provided identity.');
    const users = await this.deps.identityMatcherRepository.handle(input.authUser.username);
    if (!users || users.data.length === 0) {
      log.error('Reject authentication if no matching user is found.');
      return this.fail({ code: 401, message: 'Invalid Credentials.' });
    }

    log.debug('Validate the provided password against the stored hash.');
    const user = users.data[0];
    const isPasswordVerified = await this.deps.passwordService.verify(input.data.password, user.password as string);
    if (!isPasswordVerified) {
      log.error('Invalid Credentials.');
      return this.fail({ code: 401, message: 'Invalid Credentials.' });
    }

    log.debug('Return a success response.');
    return this.success(true);
  }
}
