import type { IControllerInput } from '@point-hub/papi';

import type { IdempotencyService, IIdempotencyRef } from '../services/idempotency.service';

// Helper to gracefully return the cached/replayed response
export async function handleDuplicateRequest(idempotency: IdempotencyService, ref: IIdempotencyRef, requestHash: string, controllerInput: IControllerInput) {
  const stored = await idempotency.lookup(ref, requestHash);
  if (!stored) {
    // If it's claimed but response isn't ready yet (request is still in-flight),
    // you can either return a 409 Conflict or poll briefly.
    controllerInput.res.status(409).json({ message: 'Request is already in progress.' });
    return;
  }

  controllerInput.res.setHeader('Idempotent-Replayed', 'true');
  controllerInput.res.status(stored.status);
  controllerInput.res.json(stored.body);
}