import { type IController, type IControllerInput } from '@point-hub/papi';

import { runInTransaction, UseCaseFailed } from '@/database/transaction';
import { EmailService } from '@/modules/_shared/services/email.service';
import { SchemaValidationService } from '@/modules/_shared/services/schema-validation.service';
import { AuditLogService } from '@/modules/audit-logs/services/audit-log.service';

import { RequestEmailVerificationRepository } from '../repositories/request-new-verification.repository';
import { RetrieveRepository } from '../repositories/retrieve.repository';
import { RetrieveManyRepository } from '../repositories/retrieve-many.repository';
import { RetrieveRawRepository } from '../repositories/retrieve-raw.repository';
import { EmailVerificationService } from '../services/email-verification.service';
import { RequestEmailVerificationUseCase } from '../use-cases/request-email-verification.use-case';

/**
 * Sends an email verification message with transactional and idempotent request handling.
 *
 * The idempotency record is completed in the same transaction as the verification
 * update to prevent duplicate processing when a request is retried.
 */
export const requestEmailVerificationController: IController = async (controllerInput: IControllerInput) => {
  try {
    // Execute the verification operation and complete the idempotency record atomically.
    const response = await runInTransaction(controllerInput.mongoClient, async ({ session, afterCommit }) => {
      const requestEmailVerificationUseCase = new RequestEmailVerificationUseCase({
        retrieveManyRepository: new RetrieveManyRepository(controllerInput.database, { session }),
        retrieveRepository: new RetrieveRepository(controllerInput.database, { session }),
        retrieveRawRepository: new RetrieveRawRepository(controllerInput.database, { session }),
        requestEmailVerificationRepository: new RequestEmailVerificationRepository(controllerInput.database, { session }),
        auditLogService: new AuditLogService(controllerInput.database, { session }),
        emailService: EmailService,
        emailVerificationService: EmailVerificationService,
        schemaValidationService: SchemaValidationService,
        afterCommit,
      });

      const result = await requestEmailVerificationUseCase.handle({
        requestId: controllerInput.req['requestId'],
        userAgent: JSON.parse(
          Array.isArray(controllerInput.req.headers['client-user-agent'])
            ? controllerInput.req.headers['client-user-agent'][0]
            : controllerInput.req.headers['client-user-agent'] ?? '{}',
        ),
        ip: controllerInput.req.ip ?? '',
        filter: { email: controllerInput.req['body']['email'] },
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