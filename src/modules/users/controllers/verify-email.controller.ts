import { type IController, type IControllerInput } from '@point-hub/papi';

import { runInTransaction, UseCaseFailed } from '@/database/transaction';
import { SchemaValidationService } from '@/modules/_shared/services/schema-validation.service';
import { UniqueValidationService } from '@/modules/_shared/services/unique-validation.service';
import { AuditLogService } from '@/modules/audit-logs/services/audit-log.service';

import { RetrieveRepository } from '../repositories/retrieve.repository';
import { RetrieveManyRepository } from '../repositories/retrieve-many.repository';
import { RetrieveRawRepository } from '../repositories/retrieve-raw.repository';
import { UpdateRepository } from '../repositories/update.repository';
import { VerifyEmailRepository } from '../repositories/verify-email.repository';
import { VerifyEmailUseCase } from '../use-cases/verify-email.use-case';

/**
 * Verifies an email address with transactional and idempotent request handling.
 *
 * The idempotency record is completed in the same transaction as the email
 * verification operation to prevent duplicate side effects when a request is retried.
 */
export const verifyEmailController: IController = async (controllerInput: IControllerInput) => {
  try {
    // Execute the verification operation and complete the idempotency record atomically.
    const response = await runInTransaction(controllerInput.mongoClient, async ({ session, afterCommit }) => {
      const verifyEmailUseCase = new VerifyEmailUseCase({
        verifyEmailRepository: new VerifyEmailRepository(controllerInput.database, { session }),
        retrieveManyRepository: new RetrieveManyRepository(controllerInput.database, { session }),
        retrieveRepository: new RetrieveRepository(controllerInput.database, { session }),
        retrieveRawRepository: new RetrieveRawRepository(controllerInput.database, { session }),
        updateRepository: new UpdateRepository(controllerInput.database, { session }),
        uniqueValidationService: new UniqueValidationService(controllerInput.database, { session }),
        auditLogService: new AuditLogService(controllerInput.database, { session }),
        schemaValidationService: SchemaValidationService,
        afterCommit,
      });

      const result = await verifyEmailUseCase.handle({
        requestId: controllerInput.req['requestId'],
        userAgent: JSON.parse(
          Array.isArray(controllerInput.req.headers['client-user-agent'])
            ? controllerInput.req.headers['client-user-agent'][0]
            : controllerInput.req.headers['client-user-agent'] ?? '{}',
        ),
        ip: controllerInput.req.ip ?? '',
        filter: {
          code: controllerInput.req['body']['code'],
        },
      });

      // Roll back the transaction when the use case reports a failure.
      if (result.status === 'failed') {
        throw new UseCaseFailed(result);
      }

      return result;
    });

    controllerInput.res.status(200);
    controllerInput.res.json(response.data);
  } catch (error) {
    // Convert use-case failures into HTTP responses after the transaction rolls back.
    if (error instanceof UseCaseFailed) {
      const { error: failure } = error.response;

      controllerInput.res.status(failure.code);
      controllerInput.res.statusMessage = failure.message;
      controllerInput.res.json(failure);
      return;
    }

    throw error;
  }
};