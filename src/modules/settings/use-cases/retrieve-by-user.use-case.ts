import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import { logger } from '@/modules/_shared/utils/logger.utils';
import type { IAuthUser } from '@/modules/users/entities/entity';

import type { ISetting } from '../entities/entity';
import type { IRetrieveByUserRepository } from '../repositories/retrieve-by-user.repository';

export interface IInput {
  authUser: IAuthUser | null
  requestId: string
  filter: {
    key?: string
  }
}

export interface IDeps {
  retrieveByUserRepository: IRetrieveByUserRepository
}

export class RetrieveByUserUseCase extends BaseUseCase<IInput, IDeps, ISetting['values']> {
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISetting['values']> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Settings',
      feature: 'RetrieveByUser',
      layer: 'UseCase',
    });

    log.debug('Verify that the user is logged in.');
    if (!input.authUser) {
      log.error('Unauthenticated request. User is not logged in.');
      return this.fail({ code: 401, message: ERROR_MESSAGES.UNAUTHENTICATED });
    }

    log.debug('Retrieve a record from the database.');
    const response = await this.deps.retrieveByUserRepository.handle({
      filter: {
        user_id: input.authUser._id,
        key: input.filter.key,
      },
    });
    if (!response) {
      log.error('Record not found.');
      return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    log.debug('Return a success response.');
    return this.success(response);
  }
}
