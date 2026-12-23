import type { IController, IControllerInput } from '@point-hub/papi';

import { RetrieveManyRepository } from '../repositories/retrieve-many.repository';
import { RetrieveManyUseCase } from '../use-cases/retrieve-many.use-case';

export const retrieveManyController: IController = async (controllerInput: IControllerInput) => {
  // Initialize repositories and utilities
  const retrieveManyRepository = new RetrieveManyRepository(controllerInput.database);

  // Initialize use case with dependencies
  const retrieveManyUseCase = new RetrieveManyUseCase({
    retrieveManyRepository,
  });

  // Execute business logic
  const response = await retrieveManyUseCase.handle({
    authUser: controllerInput.req['authUser'],
    requestId: controllerInput.req['requestId'],
    query: controllerInput.req['query'],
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
