import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import type { ISchemaValidationService } from '@/modules/_shared/services/schema-validation.service';
import { logger } from '@/modules/_shared/utils/logger.utils';
import type { IRole } from '@/modules/roles/entities/entity';

import type { IUser } from '../entities/entity';
import type { IIdentityMatcherRepository } from '../repositories/identity-matcher.repository';
import { signinRules } from '../rules/signin.rules';
import type { IPasswordService } from '../services/password.service';
import type { ITokenService } from '../services/token.service';

/**
 * Defines the input required to authenticate a user.
 */
export interface IInput {
  requestId: string
  /** Sign-in credentials. */
  data: {
    /** Username or email address used to identify the user. */
    username: string

    /** Plain-text password provided during sign-in. */
    password: string
  }
}

/**
 * Defines the dependencies required to authenticate a user.
 */
export interface IDeps {
  /** Repository for retrieving a user by username or email address. */
  identityMatcherRepository: IIdentityMatcherRepository

  /** Password service used to verify the provided password against its stored hash. */
  passwordService: Pick<IPasswordService, 'verify'>

  /** Token service used to generate access and refresh tokens. */
  tokenService: Pick<ITokenService, 'createAccessToken' | 'createRefreshToken'>

  schemaValidationService: ISchemaValidationService
}

/**
 * Represents the authenticated user's details and generated tokens.
 */
export type ISuccessData = Pick<IUser,
  | '_id'
  | 'name'
  | 'username'
  | 'email'
> & {
  /** Role and permissions assigned to the authenticated user. */
  role?: Pick<IRole, '_id' | 'name' | 'permissions'>

  /** Generated access token for API authentication. */
  access_token?: string

  /** Generated refresh token for renewing the access token. */
  refresh_token?: string
}

export class SigninUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  /**
   * Authenticates a user using their username or email address and password.
   *
   * @param input - Sign-in credentials.
   * @returns Authenticated user details and tokens, or an authentication failure.
   */
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Users',
      feature: 'Signin',
      layer: 'UseCase',
    });

    log.debug('Validating input against schema.');
    const validationErrors = this.deps.schemaValidationService.validate(input.data, signinRules);
    if (validationErrors) {
      log.error('Schema validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: validationErrors });
    }

    log.debug('Retrieve the user record matching the provided identity.');
    const users = await this.deps.identityMatcherRepository.handle(input.data.username);
    if (!users || users.data.length === 0) {
      log.error('User not found.');
      return this.fail({ code: 401, message: ERROR_MESSAGES.INVALID_CREDENTIALS });
    }

    log.debug('Validate the provided password against the stored hash.');
    const user = users.data[0];
    const isPasswordVerified = await this.deps.passwordService.verify(input.data.password, user.password as string);
    if (!isPasswordVerified) {
      log.error('Invalid credentials.');
      return this.fail({ code: 401, message: ERROR_MESSAGES.INVALID_CREDENTIALS });
    }

    log.debug('Reject authentication if the users email is not verified.');
    if (!user.is_verified) {
      log.error('User is not verified.');
      return this.fail({
        code: 422,
        message: ERROR_MESSAGES.EMAIL_VERIFICATION_REQUIRED,
        errors: {
          username: [ERROR_MESSAGES.EMAIL_VERIFICATION_MESSAGE],
        },
      });
    }

    log.debug('Generate access and refresh tokens for the authenticated user.');
    const accessToken = this.deps.tokenService.createAccessToken(user._id as string);
    const refreshToken = this.deps.tokenService.createRefreshToken(user._id as string);

    log.debug('Return a success response.');
    return this.success({
      _id: user._id,
      email: user.email,
      username: user.username,
      name: user.name,
      role: user.role,
      access_token: accessToken,
      refresh_token: refreshToken,
    });
  }
}