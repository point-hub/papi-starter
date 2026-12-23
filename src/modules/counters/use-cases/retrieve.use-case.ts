import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import { logger } from '@/modules/_shared/utils/logger.utils';
import type { ICodeGeneratorService } from '@/modules/counters/services/code-generator.service';
import type { IAuthUser } from '@/modules/users/entities/entity';

import type { IRetrieveManyRepository } from '../repositories/retrieve-many.repository';

export interface IInput {
  authUser: IAuthUser | null
  requestId: string
  filter: {
    name: string
    date: string
  }
}

export interface IDeps {
  retrieveManyRepository: IRetrieveManyRepository
  codeGeneratorService: ICodeGeneratorService
}

export interface ISuccessData {
  _id: string
  name: string
  template: string
  seq: number
  seq_pad: number
  notes?: string
  value: string
  created_at: Date
  updated_at: Date
}

export class RetrieveUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Counters',
      feature: 'Retrieve',
      layer: 'UseCase',
    });

    log.debug('Verify that the user is logged in.');
    if (!input.authUser) {
      log.error('Unauthenticated request. User is not logged in.');
      return this.fail({ code: 401, message: ERROR_MESSAGES.UNAUTHENTICATED });
    }

    log.debug('Retrieve a record from the database.');
    const response = await this.deps.retrieveManyRepository.handle({ filter: { name: input.filter.name } });
    if (response.data.length === 0) {
      log.error('Record not found.');
      return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    const data = {
      name: response.data[0].name,
      template: response.data[0].template,
      seq: response.data[0].seq,
      seq_pad: response.data[0].seq_pad,
      date: input.filter.date,
    };

    log.debug('Generate a value of selected template.');
    const value = this.deps.codeGeneratorService.generate(data);

    log.debug('Return a success response.');
    return this.success({
      _id: response.data[0]._id,
      name: response.data[0].name,
      template: response.data[0].template,
      seq: response.data[0].seq,
      seq_pad: response.data[0].seq_pad,
      value: value,
      created_at: response.data[0].created_at,
      updated_at: response.data[0].updated_at,
    });
  }
}
