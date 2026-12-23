import type { IController, IControllerInput } from '@point-hub/papi';

import { RetrieveByUserRepository } from '../repositories/retrieve-by-user.repository';
import { RetrieveByUserUseCase } from '../use-cases/retrieve-by-user.use-case';

export const retrieveByUserController: IController = async (controllerInput: IControllerInput) => {
  // Initialize repositories and utilities
  const retrieveByUserRepository = new RetrieveByUserRepository(controllerInput.database);

  // Initialize use case with dependencies
  const retrieveUseCase = new RetrieveByUserUseCase({
    retrieveByUserRepository,
  });

  // Execute business logic
  const response = await retrieveUseCase.handle({
    authUser: controllerInput.req['authUser'],
    requestId: controllerInput.req['requestId'],
    filter: {
      key: controllerInput.req.params['key'],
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
