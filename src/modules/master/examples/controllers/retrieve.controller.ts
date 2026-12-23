import type { IController, IControllerInput } from '@point-hub/papi';

import { RetrieveRepository } from '../repositories/retrieve.repository';
import { RetrieveUseCase } from '../use-cases/retrieve.use-case';

export const retrieveController: IController = async (controllerInput: IControllerInput) => {
  // Initialize repositories and utilities
  const retrieveRepository = new RetrieveRepository(controllerInput.database);

  // Initialize use case with dependencies
  const retrieveUseCase = new RetrieveUseCase({
    retrieveRepository,
  });

  // Execute business logic
  const response = await retrieveUseCase.handle({
    authUser: controllerInput.req['authUser'],
    requestId: controllerInput.req['requestId'],
    filter: {
      _id: controllerInput.req['params']['id'],
    },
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
