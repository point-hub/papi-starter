import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import { logger } from '@/modules/_shared/utils/logger.utils';

import type { IAuthUser } from '../entities/entity';
import type { IUpdateLastSeenRepository } from '../repositories/update-last-seen.repository';

export interface IInput {
  authUser: IAuthUser | null
  requestId: string
}

export interface IDeps {
  updateLastSeenRepository: IUpdateLastSeenRepository
}

export interface ISuccessData {
  matched_count: number
  modified_count: number
}

export class UpdateLastSeenUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Users',
      feature: 'UpdateLastSeen',
      layer: 'UseCase',
    });

    log.debug('Verify that the user is logged in.');
    if (!input.authUser) {
      log.error('Unauthenticated request. User is not logged in.');
      return this.fail({ code: 401, message: ERROR_MESSAGES.UNAUTHENTICATED });
    }

    log.debug('Update last seen information to the database.');
    const response = await this.deps.updateLastSeenRepository.handle(input.authUser._id);

    log.debug('Return a success response.');
    return this.success({
      matched_count: response.matched_count,
      modified_count: response.modified_count,
    });
  }
}
