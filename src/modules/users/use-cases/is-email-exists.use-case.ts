import { BaseUseCase, type IUseCaseOutputFailed, type IUseCaseOutputSuccess } from '@point-hub/papi';

import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import type { ISchemaValidationService } from '@/modules/_shared/services/schema-validation.service';
import { logger } from '@/modules/_shared/utils/logger.utils';

import type { IIsEmailExistsRepository } from '../repositories/is-email-exists.repository';
import { isEmailExistsRules } from '../rules/is-email-exists.rules';

export interface IInput {
  requestId: string
  data: {
    email: string
  }
}

export interface IDeps {
  isEmailExistsRepository: IIsEmailExistsRepository
  schemaValidationService: ISchemaValidationService
}

export interface ISuccessData {
  exists: boolean
}

export class IsEmailExistsUseCase extends BaseUseCase<IInput, IDeps, ISuccessData> {
  async handle(input: IInput): Promise<IUseCaseOutputSuccess<ISuccessData> | IUseCaseOutputFailed> {
    const log = logger.withContext({
      request_id: input.requestId,
      module: 'Users',
      feature: 'IsEmailExists',
      layer: 'UseCase',
    });

    log.debug('Validating input against schema.');
    const validationErrors = this.deps.schemaValidationService.validate(input, isEmailExistsRules);
    if (validationErrors) {
      log.error('Schema validation failed.');
      return this.fail({ code: 422, message: ERROR_MESSAGES.VALIDATION_FAILED, errors: validationErrors });
    }

    log.debug('Check if the username exists in the database.');
    const response = await this.deps.isEmailExistsRepository.handle(input.data.email);

    log.debug('Return a success response.');
    return this.success({ exists: response });
  }
}
