import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import { hasAccess } from '@/modules/_shared/utils/authorization.utils';
import { logger } from '@/modules/_shared/utils/logger.utils';
import { redact } from '@/modules/_shared/utils/redact.utils';
import type { IAuthUser } from '@/modules/users/entities/entity';

import { EXAMPLES_MODULE } from '../constants';
import type { IRetrieveOutput, IRetrieveRepository } from '../repositories/retrieve.repository';

/**
 * Defines the input required to retrieve a single example record.
 */
export interface IInput {
  /** The authenticated user requesting the record. */
  authUser: IAuthUser | null

  /** Unique identifier assigned to each incoming request. */
  requestId: string

  /** Filter criteria used to identify the record. */
  filter: {
    /** The unique ID of the example record. */
    _id: string
  }
}

/**
 * Defines the dependencies required by the retrieve use case.
 */
export interface IDeps {
  /** Repository responsible for retrieving a single example record. */
  retrieveRepository: IRetrieveRepository
}

/**
 * Use case for retrieving a single example record.
 */
export class RetrieveUseCase extends BaseUseCase<IInput, IDeps, IRetrieveOutput> {
  /**
   * Retrieves an example record by its ID.
   *
   * @param input - The authenticated user and record filter.
   * @returns The retrieved record or a failure response.
   */
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<IRetrieveOutput> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Master Examples',
      feature: 'Retrieve',
      layer: 'UseCase',
    });

    log.debug('Verify that the user is logged in.');
    if (!input.authUser) {
      log.error('Unauthenticated request. User is not logged in.');
      return this.fail({ code: 401, message: ERROR_MESSAGES.UNAUTHENTICATED });
    }

    log.debug('Verify that the user has permission to perform this action.');
    if (!hasAccess(input.authUser.role?.permissions, 'examples:read')) {
      log.error('Forbidden request. User does not have permission "examples:read".');
      return this.fail({ code: 403, message: ERROR_MESSAGES.FORBIDDEN });
    }

    log.debug('Retrieve a record from the database.');
    const response = await this.deps.retrieveRepository.handle(input.filter._id);
    if (!response) {
      log.error('Record not found.');
      return this.fail({ code: 404, message: ERROR_MESSAGES.NOT_FOUND });
    }

    log.debug('Return a success response.');
    return this.success(redact(response, EXAMPLES_MODULE.REDACT_FIELDS));
  }
}