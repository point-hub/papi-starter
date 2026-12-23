import { ApiError, type IController, type IControllerInput } from '@point-hub/papi';

import { runInTransaction, UseCaseFailed } from '@/database/transaction';
import { SchemaValidationService } from '@/modules/_shared/services/schema-validation.service';
import { UniqueValidationService } from '@/modules/_shared/services/unique-validation.service';
import { AblyService } from '@/modules/ably/services/ably.service';
import { AuditLogService } from '@/modules/audit-logs/services/audit-log.service';
import { DuplicateRequestError } from '@/modules/idempotency/errors';
import { handleDuplicateRequest } from '@/modules/idempotency/helpers/handle-duplicate-request.helper';
import { buildIdempotencyService } from '@/modules/idempotency/services/idempotency.service';

import { CreateRepository } from '../repositories/create.repository';
import { CreateUseCase } from '../use-cases/create.use-case';

/**
 * Creates a new resource and records its audit log within a MongoDB transaction.
 *
 * Uses an idempotency key to prevent duplicate resource creation and audit log
 * entries when the same request is submitted multiple times.
 *
 * @param controllerInput - Controller dependencies, request, and response.
 * @throws {ApiError} If the idempotency middleware is missing from the route.
 * @throws {DuplicateRequestError} If a duplicate request cannot be replayed.
 * @throws {Error} If an unexpected operation fails.
 */
export const createController: IController = async (controllerInput: IControllerInput) => {
  // Retrieve the idempotency context populated by the idempotency middleware.
  const idempotencyContext = controllerInput.req.idempotency;

  // Reject the request if the required middleware has not been registered.
  if (!idempotencyContext) throw new ApiError(400);

  // Create an idempotency service without a transaction session for the initial claim.
  const idempotencyService = buildIdempotencyService(controllerInput.database);

  try {
    // Claim the idempotency key before executing the resource creation.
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
    // Execute resource creation, audit logging, and idempotency completion atomically.
    const response = await runInTransaction(controllerInput.mongoClient, async ({ session, afterCommit }) => {
      // Use the same transaction session when updating the idempotency record.
      const txIdempotency = buildIdempotencyService(controllerInput.database, { session });
      // Initialize the use case with transaction-aware repositories and services.
      const createUseCase = new CreateUseCase({
        createRepository: new CreateRepository(controllerInput.database, { session }),
        auditLogService: new AuditLogService(controllerInput.database, { session }),
        uniqueValidationService: new UniqueValidationService(controllerInput.database, { session }),
        ablyService: AblyService,
        schemaValidationService: SchemaValidationService,
        afterCommit,
      });

      // Execute the creation workflow using authenticated user and request metadata.
      const result = await createUseCase.handle({
        authUser: controllerInput.req['authUser'],
        requestId: controllerInput.req['requestId'],
        userAgent: JSON.parse(
          Array.isArray(controllerInput.req.headers['client-user-agent'])
            ? controllerInput.req.headers['client-user-agent'][0]
            : controllerInput.req.headers['client-user-agent'] ?? '{}',
        ),
        ip: controllerInput.req.ip ?? '',
        data: controllerInput.req['body'],
      });

      // Throwing forces the transaction to roll back when the use case fails.
      if (result.status === 'failed') throw new UseCaseFailed(result);
      // Store the successful response in the same transaction as the resource and audit log.
      // This ensures the idempotency record cannot be completed if resource creation rolls back.
      await txIdempotency.complete(idempotencyContext.ref, {
        status: 201,
        body: result.data,
      });
      return result;
    });

    // Send the successful creation response after the transaction commits.
    controllerInput.res.status(201);
    controllerInput.res.json(response.data);
  } catch (error) {
    // Free the claim so the client can retry with the same key.
    await idempotencyService
      .release(idempotencyContext.ref, idempotencyContext.requestHash)
      // Never let cleanup mask the real error.
      .catch(() => { });

    // Handle duplicate requests detected during the transaction.
    if (error instanceof DuplicateRequestError) {
      // The transaction has ended, so use a service without a session to read the stored response.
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