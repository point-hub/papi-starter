import type { IController, IControllerInput } from '@point-hub/papi';

import { FieldHistoriesRepository } from '../repositories/field-histories.repository';
import { FieldHistoriesUseCase } from '../use-cases/field-histories.use-case';

export const fieldHistoriesController: IController = async (controllerInput: IControllerInput) => {
  // Initialize repositories and utilities
  const fieldHistoriesRepository = new FieldHistoriesRepository(controllerInput.database);

  // Initialize use case with dependencies
  const fieldHistoriesUseCase = new FieldHistoriesUseCase({
    fieldHistoriesRepository,
  });

  // Execute business logic
  const response = await fieldHistoriesUseCase.handle({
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
