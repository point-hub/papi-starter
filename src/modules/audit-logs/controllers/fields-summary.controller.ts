import type { IController, IControllerInput } from '@point-hub/papi';

import { FieldsSummaryRepository } from '../repositories/fields-summary.repository';
import { FieldsSummaryUseCase } from '../use-cases/fields-summary.use-case';

export const fieldsSummaryController: IController = async (controllerInput: IControllerInput) => {
  // Initialize repositories and utilities
  const fieldsSummaryRepository = new FieldsSummaryRepository(controllerInput.database);

  // Initialize use case with dependencies
  const fieldsSummaryUseCase = new FieldsSummaryUseCase({
    fieldsSummaryRepository,
  });

  // Execute business logic
  const response = await fieldsSummaryUseCase.handle({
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
