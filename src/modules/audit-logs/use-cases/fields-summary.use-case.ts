import { BaseUseCase, type IPagination, type IQuery, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import { hasAccess } from '@/modules/_shared/utils/authorization.utils';
import { logger } from '@/modules/_shared/utils/logger.utils';
import type { IAuthUser } from '@/modules/users/entities/entity';

import type { IFieldsSummaryRepository, IFieldSummaryOutput } from '../repositories/fields-summary.repository';

export interface IInput {
  authUser: IAuthUser | null
  requestId: string
  query?: IQuery
}

export interface IDeps {
  fieldsSummaryRepository: IFieldsSummaryRepository
}

export interface ISuccessData {
  data: Partial<IFieldSummaryOutput>[]
  pagination: IPagination
}

export class FieldsSummaryUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Audit Logs',
      feature: 'FieldSummary',
      layer: 'UseCase',
    });

    log.debug('Verify that the user is logged in.');
    if (!input.authUser) {
      log.error('Unauthenticated request. User is not logged in.');
      return this.fail({ code: 401, message: ERROR_MESSAGES.UNAUTHENTICATED });
    }

    log.debug('Verify that the user has permission to perform this action.');
    if (!hasAccess(input.authUser.role?.permissions, 'audit-logs:read')) {
      log.error('Forbidden request. User does not have permission "audit-logs:read".');
      return this.fail({ code: 403, message: ERROR_MESSAGES.FORBIDDEN });
    }

    log.debug('Retrieve audit logs from the repository using the provided query.');
    const response = await this.deps.fieldsSummaryRepository.handle(input.query);

    log.debug('Return a success response.');
    return this.success(response);
  }
}
