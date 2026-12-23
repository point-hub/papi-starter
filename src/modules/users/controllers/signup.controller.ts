import { type IController, type IControllerInput } from '@point-hub/papi';

import { runInTransaction, UseCaseFailed } from '@/database/transaction';
import { EmailService } from '@/modules/_shared/services/email.service';
import { SchemaValidationService } from '@/modules/_shared/services/schema-validation.service';
import { UniqueValidationService } from '@/modules/_shared/services/unique-validation.service';
import { AuditLogService } from '@/modules/audit-logs/services/audit-log.service';
import { RetrieveManyRepository as RoleRetrieveManyRepository } from '@/modules/roles/repositories/retrieve-many.repository';

import { RetrieveRepository } from '../repositories/retrieve.repository';
import { SignupRepository } from '../repositories/signup.repository';
import { EmailVerificationService } from '../services/email-verification.service';
import { PasswordService } from '../services/password.service';
import { SignupUseCase } from '../use-cases/signup.use-case';

/**
 * Registers a new user with transactional and idempotent request handling.
 *
 * The idempotency record is completed in the same transaction as the signup
 * operation to prevent duplicate user creation and side effects on retries.
 */
export const signupController: IController = async (controllerInput: IControllerInput) => {
  try {
    // Execute signup and complete the idempotency record atomically.
    const response = await runInTransaction(controllerInput.mongoClient, async ({ session, afterCommit }) => {
      const signupUseCase = new SignupUseCase({
        signupRepository: new SignupRepository(controllerInput.database, { session }),
        retrieveRepository: new RetrieveRepository(controllerInput.database, { session }),
        roleRetrieveManyRepository: new RoleRetrieveManyRepository(controllerInput.database, { session }),
        auditLogService: new AuditLogService(controllerInput.database, { session }),
        uniqueValidationService: new UniqueValidationService(controllerInput.database, { session }),
        emailService: EmailService,
        emailVerificationService: EmailVerificationService,
        passwordService: PasswordService,
        schemaValidationService: SchemaValidationService,
        afterCommit,
      });

      const result = await signupUseCase.handle({
        requestId: controllerInput.req['requestId'],
        userAgent: JSON.parse(
          Array.isArray(controllerInput.req.headers['client-user-agent'])
            ? controllerInput.req.headers['client-user-agent'][0]
            : controllerInput.req.headers['client-user-agent'] ?? '{}',
        ),
        ip: controllerInput.req.ip ?? '',
        data: controllerInput.req['body'],
      });

      // Roll back the transaction when the use case reports a failure.
      if (result.status === 'failed') {
        throw new UseCaseFailed(result);
      }

      return result;
    });

    controllerInput.res.status(201);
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

    if (!controllerInput.res.headersSent) {
      controllerInput.res.status(500).json({ code: 500, message: 'Internal server error' });
    }
  }
};