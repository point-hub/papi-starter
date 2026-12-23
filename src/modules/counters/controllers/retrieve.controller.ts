import type { IController, IControllerInput } from '@point-hub/papi';

import { CodeGeneratorService } from '@/modules/counters/services/code-generator.service';

import { RetrieveManyRepository } from '../repositories/retrieve-many.repository';
import { RetrieveUseCase } from '../use-cases/retrieve.use-case';

export const retrieveController: IController = async (controllerInput: IControllerInput) => {
  // Initialize repositories and utilities
  const retrieveManyRepository = new RetrieveManyRepository(controllerInput.database);
  const codeGeneratorService = new CodeGeneratorService(controllerInput.database);

  // Initialize use case with dependencies
  const retrieveUseCase = new RetrieveUseCase({
    retrieveManyRepository,
    codeGeneratorService,
  });

  // Execute business logic
  const response = await retrieveUseCase.handle({
    authUser: controllerInput.req['authUser'],
    requestId: controllerInput.req['requestId'],
    filter: {
      name: controllerInput.req.query['name'] as string,
      date: controllerInput.req.query['date'] as string,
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
