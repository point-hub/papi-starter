import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import type { ISchemaValidationService } from '@/modules/_shared/services/schema-validation.service';
import { logger } from '@/modules/_shared/utils/logger.utils';

import type { IRetrieveRepository } from '../repositories/retrieve.repository';
import { verifyTokenRules } from '../rules/verify-token.rules';
import type { ITokenService } from '../services/token.service';

export interface IInput {
  requestId: string
  data: {
    token: string
  }
}

export interface IDeps {
  retrieveRepository: IRetrieveRepository
  tokenService: ITokenService
  schemaValidationService: ISchemaValidationService
}

export interface ISuccessData {
  _id: string
  email: string
  username: string
  name: string
}

export class VerifyTokenUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Users',
      feature: 'VerifyToken',
      layer: 'UseCase',
    });

    log.debug('Validating input against schema.');
    const validationErrors = this.deps.schemaValidationService.validate(input, verifyTokenRules);
    if (validationErrors) {
      log.error('Schema validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: validationErrors });
    }

    log.debug('Verify the authenticity and validity of the provided token.');
    const decodedToken = this.deps.tokenService.verifyToken(input.data.token);
    if (!decodedToken) {
      log.error('Verify the authenticity and validity of the provided token failed.');
      return this.fail({
        code: 401,
        message: 'Token verification failed',
      });
    }

    log.debug('Decode the token payload and extract the user identifier.');
    const userId = decodedToken.sub as string;

    log.debug('Retrieve the corresponding user record from the repository.');
    const response = await this.deps.retrieveRepository.handle(userId);
    if (!response) {
      log.error('Return a failure response if the data does not exist.');
      return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    log.debug('Return a success response.');
    return this.success({
      _id: response._id,
      username: response.username as string,
      email: response.email as string,
      name: response.name as string,
    });
  }
}
