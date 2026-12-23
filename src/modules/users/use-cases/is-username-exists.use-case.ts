import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import type { ISchemaValidationService } from '@/modules/_shared/services/schema-validation.service';
import { logger } from '@/modules/_shared/utils/logger.utils';

import type { IIsUsernameExistsRepository } from '../repositories/is-username-exists.repository';
import { isUsernameExistsRules } from '../rules/is-username-exists.rules';

export interface IInput {
  requestId: string
  data: {
    username: string
  }
}

export interface IDeps {
  isUsernameExistsRepository: IIsUsernameExistsRepository
  schemaValidationService: ISchemaValidationService
}

export interface ISuccessData {
  exists: boolean
}

export class IsUsernameExistsUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Users',
      feature: 'IsUsernameExists',
      layer: 'UseCase',
    });

    log.debug('Validating input against schema.');
    const validationErrors = this.deps.schemaValidationService.validate(input, isUsernameExistsRules);
    if (validationErrors) {
      log.error('Schema validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: validationErrors });
    }

    log.debug('Check if the username exists in the database.');
    const response = await this.deps.isUsernameExistsRepository.handle(input.data.username);

    log.debug('Return a success response.');
    return this.success({ exists: response });
  }
}
