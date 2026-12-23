
import {
  BaseUseCase,
  type IUseCaseOutputFailed,
  type IUseCaseOutputSuccess,
} from '@point-hub/papi';

import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import type { ISchemaValidationService } from '@/modules/_shared/services/schema-validation.service';
import type { IUserAgent } from '@/modules/_shared/types/user-agent.type';
import { logger } from '@/modules/_shared/utils/logger.utils';
import type { IAuthUser } from '@/modules/users/entities/entity';

import { UpdateSettingEntity } from '../entities/update.entity';
import type { IUpdateByUserRepository } from '../repositories/update-by-user.repository';
import { updateRules } from '../rules/update.rules';

/**
 * Defines the input required to update user settings.
 */
export interface IInput {
  ip: string
  authUser: IAuthUser | null
  requestId: string
  userAgent: IUserAgent
  filter: {
    key: string
  }
  /** Settings values to update. */
  data: Record<string, unknown>;
}

/**
 * Defines the dependencies required by the update use case.
 */
export interface IDeps {
  /** Repository for updating user settings. */
  updateByUserRepository: IUpdateByUserRepository;

  /** Service for validating input against schema rules. */
  schemaValidationService: ISchemaValidationService;
}

/**
 * Defines the successful response data.
 */
export interface ISuccessData {
  matched_count: number;
  modified_count: number;
}

/**
 * Use case for updating user settings.
 */
export class UpdateByUserUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  async handle(
    input: IInput,
  ): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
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

    log.debug('Validating input against schema.');
    const validationErrors = this.deps.schemaValidationService.validate(input.data, updateRules);
    if (validationErrors) {
      log.error('Schema validation failed.');
      return this.fail({
        code: 422,
        message: ERROR_MESSAGES.VALIDATION_FAILED,
        errors: validationErrors,
      });
    }

    log.debug('Normalizes data.');
    const settingEntity = new UpdateSettingEntity({
      values: {
        [input.filter.key]: input.data,
      },
      updated_at: new Date(),
      updated_by_id: input.authUser._id,
    });

    log.debug('Save the data to the database.');
    const response = await this.deps.updateByUserRepository.handle(
      input.authUser._id,
      settingEntity.data,
    );
    if (response.matched_count === 0) {
      log.error('Record not found.');
      return this.fail({
        code: 404,
        message: ERROR_MESSAGES.NOT_FOUND,
      });
    }

    log.debug('Return a success response.');
    return this.success({
      matched_count: response.matched_count,
      modified_count: response.modified_count,
    });
  }
}
