import { type IController, type IControllerInput } from '@point-hub/papi';

import { SchemaValidationService } from '@/modules/_shared/services/schema-validation.service';

import { IsUsernameExistsRepository } from '../repositories/is-username-exists.repository';
import { IsUsernameExistsUseCase } from '../use-cases/is-username-exists.use-case';

export const isUsernameExistsController: IController = async (controllerInput: IControllerInput) => {
  // Initialize repositories and utilities
  const isUsernameExistsRepository = new IsUsernameExistsRepository(controllerInput.database);

  // Initialize use case with dependencies
  const isUsernameExistsUseCase = new IsUsernameExistsUseCase({
    isUsernameExistsRepository,
    schemaValidationService: SchemaValidationService,
  });

  // Execute business logic
  const response = await isUsernameExistsUseCase.handle({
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
