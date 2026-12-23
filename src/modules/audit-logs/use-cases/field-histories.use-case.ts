import { BaseUseCase, type IPagination, type IQuery, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import { hasAccess } from '@/modules/_shared/utils/authorization.utils';
import { logger } from '@/modules/_shared/utils/logger.utils';
import type { IAuthUser } from '@/modules/users/entities/entity';

import type { IFieldHistoriesRepository } from '../repositories/field-histories.repository';

export interface IInput {
  authUser: IAuthUser | null
  requestId: string
  query?: IQuery
}

export interface IDeps {
  fieldHistoriesRepository: IFieldHistoriesRepository
}

export interface ISuccessData {
  data: {
    _id?: string
    operation_id?: string
    entity_type?: string
    entity_id?: string
    entity_ref?: string
    actor_type?: string
    actor_id?: string
    actor_name?: string
    actor?: IAuthUser
    action?: string
    module?: string
    system_reason?: string
    user_reason?: string
    changes?: {
      summary?: {
        fields?: string[]
        count?: number
      }
      snapshot?: {
        before?: object
        after?: object
      }
    }
    metadata?: {
      ip?: string
      device?: {
        type?: string
        model?: string
        vendor?: string
      }
      browser?: {
        type?: string
        name?: string
        version?: string
      }
      os?: {
        name?: string
        version?: string
      }
    }
    created_at?: Date
  }[]
  pagination: IPagination
}

export class FieldHistoriesUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Audit Logs',
      feature: 'FieldHistories',
      layer: 'UseCase',
    });

    log.debug('Verify that the user is logged in.');
    if (!input.authUser) {
      log.error('Unauthenticated request. User is not logged in.');
      return this.fail({ code: 401, message: ERROR_MESSAGES.UNAUTHENTICATED });
    }

    log.debug('Verify that the user has permission to perform this action.');
    if (!hasAccess(input.authUser?.role?.permissions, 'audit-logs:read')) {
      log.error('Forbidden request. User does not have permission "audit-logs:read".');
      return this.fail({ code: 403, message: ERROR_MESSAGES.FORBIDDEN });
    }

    log.debug('Retrieve audit logs from the repository using the provided query.');
    const response = await this.deps.fieldHistoriesRepository.handle(input.query);

    log.debug('Return a success response.');
    return this.success(response);
  }
}
