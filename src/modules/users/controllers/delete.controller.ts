import { ApiError, type IController, type IControllerInput } from '@point-hub/papi';

import { runInTransaction, UseCaseFailed } from '@/database/transaction';
import { AblyService } from '@/modules/ably/services/ably.service';
import { AuditLogService } from '@/modules/audit-logs/services/audit-log.service';
import { DuplicateRequestError } from '@/modules/idempotency/errors';
import { handleDuplicateRequest } from '@/modules/idempotency/helpers/handle-duplicate-request.helper';
import { buildIdempotencyService } from '@/modules/idempotency/services/idempotency.service';

import { DeleteRepository } from '../repositories/delete.repository';
import { RetrieveRepository } from '../repositories/retrieve.repository';
import { RetrieveRawRepository } from '../repositories/retrieve-raw.repository';
import { DeleteUseCase } from '../use-cases/delete.use-case';

/**
 * Deletes a resource with transactional and idempotent request handling.
 *
 * The idempotency record is completed in the same transaction as the deletion
 * to prevent duplicate side effects when a request is retried.
 */
export const deleteController: IController = async (controllerInput: IControllerInput) => {
  const idempotencyContext = controllerInput.req.idempotency;

  if (!idempotencyContext) {
    throw new ApiError(400);
  }

  const idempotencyService = buildIdempotencyService(controllerInput.database);

  // Claim the idempotency key before executing the delete operation.
  try {
    await idempotencyService.claim(idempotencyContext.ref, idempotencyContext.requestHash);
  } catch (error) {
    if (error instanceof DuplicateRequestError) {
      return await handleDuplicateRequest(
        idempotencyService,
        idempotencyContext.ref,
        idempotencyContext.requestHash,
        controllerInput,
      );
    }

    throw error;
  }

  try {
    // Execute the deletion and complete the idempotency record atomically.
    const response = await runInTransaction(controllerInput.mongoClient, async ({ session, afterCommit }) => {
      const txIdempotencyService = buildIdempotencyService(controllerInput.database, { session });

      const deleteUseCase = new DeleteUseCase({
        deleteRepository: new DeleteRepository(controllerInput.database, { session }),
        retrieveRepository: new RetrieveRepository(controllerInput.database, { session }),
        retrieveRawRepository: new RetrieveRawRepository(controllerInput.database, { session }),
        ablyService: AblyService,
        auditLogService: new AuditLogService(controllerInput.database, { session }),
        afterCommit,
      });

      const result = await deleteUseCase.handle({
        authUser: controllerInput.req['authUser'],
        requestId: controllerInput.req['requestId'],
        userAgent: JSON.parse(
          Array.isArray(controllerInput.req.headers['client-user-agent'])
            ? controllerInput.req.headers['client-user-agent'][0]
            : controllerInput.req.headers['client-user-agent'] ?? '{}',
        ),
        ip: controllerInput.req.ip ?? '',
        filter: {
          _id: controllerInput.req['params']['id'],
        },
        data: {
          reason: controllerInput.req['body']?.['reason'],
        },
      });

      // Roll back the transaction when the use case reports a failure.
      if (result.status === 'failed') {
        throw new UseCaseFailed(result);
      }

      // Store the response in the same transaction as the deletion.
      await txIdempotencyService.complete(idempotencyContext.ref, {
        status: 200,
        body: result.data,
      });

      return result;
    });

    controllerInput.res.status(200);
    controllerInput.res.json(response.data);
  } catch (error) {
    // Free the claim so the client can retry with the same key.
    await idempotencyService
      .release(idempotencyContext.ref, idempotencyContext.requestHash)
      // Never let cleanup mask the real error.
      .catch(() => { });

    // Return the stored response when a concurrent request already completed.
    if (error instanceof DuplicateRequestError) {
      const storedResponse = await idempotencyService.lookup(idempotencyContext.ref, idempotencyContext.requestHash);

      if (!storedResponse) {
        throw error;
      }

      controllerInput.res.setHeader('Idempotent-Replayed', 'true');
      controllerInput.res.status(storedResponse.status);
      controllerInput.res.json(storedResponse.body);
      return;
    }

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