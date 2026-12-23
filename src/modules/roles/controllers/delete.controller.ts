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
 * Deletes an existing resource and records the operation in the audit log.
 *
 * Uses an idempotency key to prevent duplicate delete operations and audit
 * log entries when the same request is submitted multiple times.
 *
 * @param controllerInput - Controller dependencies, request, and response.
 * @throws {ApiError} If the idempotency middleware is missing from the route.
 * @throws {DuplicateRequestError} If a duplicate request cannot be replayed.
 * @throws {Error} If an unexpected operation fails.
 */
export const deleteController: IController = async (controllerInput: IControllerInput) => {
  // Retrieve the idempotency context populated by the idempotency middleware.
  const idempotencyContext = controllerInput.req.idempotency;

  // Reject the request if the required middleware has not been registered.
  if (!idempotencyContext) throw new ApiError(400);

  // Create an idempotency service without a transaction session for the initial claim.
  const idempotencyService = buildIdempotencyService(controllerInput.database);

  try {
    // Claim the idempotency key before executing the delete operation.
    await idempotencyService.claim(idempotencyContext.ref, idempotencyContext.requestHash);
  } catch (error) {
    // Replay the previous response when this request has already been processed.
    if (error instanceof DuplicateRequestError) {
      return await handleDuplicateRequest(
        idempotencyService,
        idempotencyContext.ref,
        idempotencyContext.requestHash,
        controllerInput,
      );
    }

    // Propagate errors unrelated to duplicate requests.
    throw error;
  }

  try {
    // Execute the delete operation, audit logging, and idempotency completion atomically.
    const response = await runInTransaction(controllerInput.mongoClient, async ({ session, afterCommit }) => {
      // Use the same transaction session when updating the idempotency record.
      const txIdempotency = buildIdempotencyService(controllerInput.database, { session });

      // Initialize the delete use case with transaction-aware dependencies.
      const deleteUseCase = new DeleteUseCase({
        deleteRepository: new DeleteRepository(controllerInput.database, { session }),
        retrieveRepository: new RetrieveRepository(controllerInput.database, { session }),
        retrieveRawRepository: new RetrieveRawRepository(controllerInput.database, { session }),
        ablyService: AblyService,
        auditLogService: new AuditLogService(controllerInput.database, { session }),
        afterCommit,
      });

      // Execute the delete workflow using authenticated user and request metadata.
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

      // Throwing forces the transaction to roll back when the use case fails.
      if (result.status === 'failed') throw new UseCaseFailed(result);

      // Store the successful response in the same transaction as the delete operation.
      // This prevents the idempotency record from completing if the delete operation rolls back.
      await txIdempotency.complete(idempotencyContext.ref, {
        status: 200,
        body: result.data,
      });

      return result;
    });

    // Send the successful response after the transaction commits.
    controllerInput.res.status(200);
    controllerInput.res.json(response.data);
  } catch (error) {
    // Free the claim so the client can retry with the same key.
    await idempotencyService
      .release(idempotencyContext.ref, idempotencyContext.requestHash)
      // Never let cleanup mask the real error.
      .catch(() => { });

    // Handle duplicate requests detected during the transaction.
    if (error instanceof DuplicateRequestError) {
      // The transaction has ended, so read the stored response without a session.
      const stored = await idempotencyService.lookup(
        idempotencyContext.ref,
        idempotencyContext.requestHash,
      );

      // Propagate the original error if no completed response is available.
      if (!stored) throw error;

      // Mark the response as replayed so the client can identify an idempotent response.
      controllerInput.res.setHeader('Idempotent-Replayed', 'true');
      controllerInput.res.status(stored.status);
      controllerInput.res.json(stored.body);
      return;
    }

    // Convert a failed use case result into an HTTP response.
    if (error instanceof UseCaseFailed) {
      const { error: failure } = error.response;

      controllerInput.res.status(failure.code);
      controllerInput.res.statusMessage = failure.message;
      controllerInput.res.json(failure);
      return;
    }

    // Let the global error handler process unexpected errors.
    throw error;
  }
};