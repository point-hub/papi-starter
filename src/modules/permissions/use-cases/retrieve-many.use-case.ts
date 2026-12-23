import { BaseUseCase, type IPagination, type IQuery, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import { logger } from '@/modules/_shared/utils/logger.utils';
import { redact } from '@/modules/_shared/utils/redact.utils';
import type { IAuthUser } from '@/modules/users/entities/entity';

import { PERMISSIONS_MODULE } from '../constants';
import type { IRetrieveOutput } from '../repositories/retrieve.repository';
import type { IRetrieveManyRepository } from '../repositories/retrieve-many.repository';

export interface IInput {
  authUser: IAuthUser | null
  requestId: string
  query: IQuery
}

export interface IDeps {
  retrieveManyRepository: IRetrieveManyRepository
}

export interface ISuccessData {
  data: IRetrieveOutput[]
  pagination: IPagination
}
/**
 * Retrieve Permissions.
 */
export class RetrieveManyUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Permissions',
      feature: 'RetrieveMany',
      layer: 'UseCase',
    });

    log.debug('Retrieve all data from the database.');
    const response = await this.deps.retrieveManyRepository.handle(input.query);

    log.debug('Return a success response.');
    return this.success({
      // Strip fields that must never reach the client.
      data: response.data.map(item => redact(item, PERMISSIONS_MODULE.REDACT_FIELDS)),
      pagination: response.pagination,
    });
  }
}
