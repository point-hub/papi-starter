import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import { hasAccess } from '@/modules/_shared/utils/authorization.utils';
import { logger } from '@/modules/_shared/utils/logger.utils';
import { redact } from '@/modules/_shared/utils/redact.utils';
import type { IAuthUser } from '@/modules/users/entities/entity';

import { ROLES_MODULE } from '../constants';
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

export class RetrieveUseCase extends BaseUseCase<IInput, IDeps, IRetrieveOutput> {
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<IRetrieveOutput> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Roles',
      feature: 'Retrieve',
      layer: 'UseCase',
    });

    log.debug('Verify that the user is logged in.');
    if (!input.authUser) {
      log.error('Unauthenticated request. User is not logged in.');
      return this.fail({ code: 401, message: ERROR_MESSAGES.UNAUTHENTICATED });
    }

    log.debug('Verify that the user has permission to perform this action.');
    if (!hasAccess(input.authUser.role?.permissions, 'roles:read')) {
      log.error('Forbidden request. User does not have permission "roles:read".');
      return this.fail({ code: 403, message: ERROR_MESSAGES.FORBIDDEN });
    }

    log.debug('Retrieve a record from the database.');
    const response = await this.deps.retrieveRepository.handle(input.filter._id);
    if (!response) {
      log.error('Record not found.');
      return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    log.debug('Return a success response.');
    return this.success(redact(response, ROLES_MODULE.REDACT_FIELDS));
  }
}
