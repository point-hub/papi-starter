import { type IController, type IControllerInput } from '@point-hub/papi';

import { SchemaValidationService } from '@/modules/_shared/services/schema-validation.service';

import { IsEmailExistsRepository } from '../repositories/is-email-exists.repository';
import { IsEmailExistsUseCase } from '../use-cases/is-email-exists.use-case';

export const isEmailExistsController: IController = async (controllerInput: IControllerInput) => {
  // Initialize repositories and utilities
  const isEmailExistsRepository = new IsEmailExistsRepository(controllerInput.database);

  // Initialize use case with dependencies
  const isEmailExistsUseCase = new IsEmailExistsUseCase({
    isEmailExistsRepository,
    schemaValidationService: SchemaValidationService,
  });

  // Execute business logic
  const response = await isEmailExistsUseCase.handle({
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
