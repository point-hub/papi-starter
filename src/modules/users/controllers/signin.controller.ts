import type { IController, IControllerInput } from '@point-hub/papi';

import { COOKIE_NAMES } from '@/modules/_shared/constants/cookie.constants';
import { SchemaValidationService } from '@/modules/_shared/services/schema-validation.service';

import { IdentityMatcherRepository } from '../repositories/identity-matcher.repository';
import { PasswordService } from '../services/password.service';
import { TokenService } from '../services/token.service';
import { SigninUseCase } from '../use-cases/signin.use-case';

export const signinController: IController = async (controllerInput: IControllerInput) => {
  // Initialize repositories and utilities
  const identityMatcherRepository = new IdentityMatcherRepository(controllerInput.database);

  // Initialize use case with dependencies
  const signinUseCase = new SigninUseCase({
    identityMatcherRepository,
    passwordService: PasswordService,
    tokenService: TokenService,
    schemaValidationService: SchemaValidationService,
  });

  // Execute business logic
  const response = await signinUseCase.handle({
    requestId: controllerInput.req['requestId'],
    data: controllerInput.req['body'],
  });

  // Handle failed response
  if (response.status === 'failed') {
    controllerInput.res.status(response.error.code);
    controllerInput.res.statusMessage = response.error.message;
    controllerInput.res.json(response.error);
    return;
  }

  // Commit transaction and send response
  controllerInput.res.status(200);
  controllerInput.res.cookie(COOKIE_NAMES.ACCESS_TOKEN, response.data.access_token, {
    secure: true,
    httpOnly: true,
    sameSite: 'none',
    expires: new Date(Date.now() + 10 * 1000), // 30 minutes,
  });
  controllerInput.res.cookie(COOKIE_NAMES.REFRESH_TOKEN, response.data.refresh_token, {
    secure: true,
    httpOnly: true,
    sameSite: 'none',
    expires: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
  });
  controllerInput.res.json(response.data);
};
