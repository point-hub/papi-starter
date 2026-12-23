import type { IController, IControllerInput } from '@point-hub/papi';

import { SchemaValidationService } from '@/modules/_shared/services/schema-validation.service';

import { IdentityMatcherRepository } from '../repositories/identity-matcher.repository';
import { PasswordService } from '../services/password.service';
import { VerifyPasswordUseCase } from '../use-cases/verify-password.use-case';

export const verifyPasswordController: IController = async (controllerInput: IControllerInput) => {
  // Initialize repositories and utilities
  const identityMatcherRepository = new IdentityMatcherRepository(controllerInput.database);

  // Initialize use case with dependencies
  const verifyPasswordUseCase = new VerifyPasswordUseCase({
    identityMatcherRepository,
    passwordService: PasswordService,
    schemaValidationService: SchemaValidationService,
  });

  // Execute business logic
  const response = await verifyPasswordUseCase.handle({
    authUser: controllerInput.req['authUser'],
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
  controllerInput.res.json(response.data);
};
