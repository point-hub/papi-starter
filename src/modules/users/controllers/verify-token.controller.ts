import { type IController, type IControllerInput } from '@point-hub/papi';

import { UseCaseFailed } from '@/database/transaction';
import { COOKIE_NAMES } from '@/modules/_shared/constants/cookie.constants';
import { SchemaValidationService } from '@/modules/_shared/services/schema-validation.service';

import { RetrieveRepository } from '../repositories/retrieve.repository';
import { TokenService } from '../services/token.service';
import { VerifyTokenUseCase } from '../use-cases/verify-token.use-case';

/**
 * Verifies the access token from the request cookie.
 */
export const verifyTokenController: IController = async (controllerInput: IControllerInput) => {
  try {
    // Initialize the use case with its dependencies.
    const verifyTokenUseCase = new VerifyTokenUseCase({
      retrieveRepository: new RetrieveRepository(controllerInput.database),
      tokenService: TokenService,
      schemaValidationService: SchemaValidationService,
    });

    // Verify the access token.
    const response = await verifyTokenUseCase.handle({
      requestId: controllerInput.req['requestId'],
      data: {
        token: controllerInput.req['cookies'][COOKIE_NAMES.ACCESS_TOKEN],
      },
    });

    // Return the successful response.
    if (response.status === 'failed') {
      throw new UseCaseFailed(response);
    }

    controllerInput.res.status(200);
    controllerInput.res.json(response.data);
  } catch (error) {
    if (error instanceof UseCaseFailed) {
      const { error: failure } = error.response;

      controllerInput.res.status(failure.code);
      controllerInput.res.statusMessage = failure.message;
      controllerInput.res.json(failure);
      return;
    }

    throw error;
  }
};