import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import { logger } from '@/modules/_shared/utils/logger.utils';
import { redact } from '@/modules/_shared/utils/redact.utils';

import { USERS_MODULE } from '../constants';
import type { IAuthUser } from '../entities/entity';
import type { IRetrieveOutput, IRetrieveRepository } from '../repositories/retrieve.repository';

export interface IInput {
  authUser: IAuthUser | null
  requestId: string
  filter: {
    _id: string
  }
}

export interface IDeps {
  retrieveRepository: IRetrieveRepository
}

export type ISuccessData = Pick<IRetrieveOutput,
  | '_id'
  | 'username'
  | 'name'
  | 'email'
  | 'role'
  | 'notes'
  | 'is_archived'
  | 'created_at'
>


export class RetrieveUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Users',
      feature: 'Retrieve',
      layer: 'UseCase',
    });

    log.debug('Verify that the user is logged in.');
    if (!input.authUser) {
      log.error('Unauthenticated request. User is not logged in.');
      return this.fail({ code: 401, message: ERROR_MESSAGES.UNAUTHENTICATED });
    }

    log.debug('Retrieve a record from the database.');
    const response = await this.deps.retrieveRepository.handle(input.filter._id);
    if (!response) {
      log.error('Record not found.');
      return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    log.debug('Return a success response.');
    return this.success(redact(response, USERS_MODULE.REDACT_FIELDS));
  }
}
