import type { IController, IControllerInput } from '@point-hub/papi';

import { UseCaseFailed } from '@/database/transaction';

import { UpdateLastSeenRepository } from '../repositories/update-last-seen.repository';
import { UpdateLastSeenUseCase } from '../use-cases/update-last-seen.use-case';

/**
 * Updates the authenticated user's last-seen timestamp.
 * Stores the idempotency response in the same transaction as the update.
 */
export const updateLastSeenController: IController = async (
  controllerInput: IControllerInput,
) => {
  try {
    const updateLastSeenUseCase = new UpdateLastSeenUseCase({
      updateLastSeenRepository: new UpdateLastSeenRepository(controllerInput.database),
    });

    const result = await updateLastSeenUseCase.handle({
      authUser: controllerInput.req['authUser'],
      requestId: controllerInput.req['requestId'],
    });

    if (result.status === 'failed') {
      throw new UseCaseFailed(result);
    }

    controllerInput.res.status(200);
    controllerInput.res.json(result.data);
  } catch (error) {
    if (error instanceof UseCaseFailed) {
      const { error: failure } = error.response;

      controllerInput.res.status(failure.code);
      controllerInput.res.statusMessage = failure.message;
      controllerInput.res.json(failure);
      return;
    }

    throw error;
  }
};