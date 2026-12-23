import { ApiError, type IMiddleware, type IMiddlewareInput } from '@point-hub/papi';
import type { Db } from 'mongodb';

import { RequestInProgressError, RequestMismatchError } from '@/modules/idempotency/errors';
import { buildIdempotencyService } from '@/modules/idempotency/services/idempotency.service';

const KEY_PATTERN = /^[\w-]{8,128}$/;

/**
 * Middleware: Idempotency for routes that opt in.
 *
 * Add it to a route's `middlewares` after `authMiddleware` so `req.authUser` is set.
 *
 * - Requires a valid `Idempotency-Key` header (400 otherwise).
 * - Rejects a key reused with a different body (422).
 * - Sets `req.idempotency = { ref, requestHash }` for the controller.
 *
 * It does not send responses. The controller claims the key inside its
 * transaction and replays the stored response on a duplicate.
 */
export const idempotencyMiddleware: IMiddleware = async (middlewareInput: IMiddlewareInput) => {
  const { req, database } = middlewareInput;

  const key = req['headers']['idempotency-key'] as string | undefined;
  if (!key || !KEY_PATTERN.test(key)) {
    throw new ApiError(400);
  }
  const path = String(req['originalUrl'] ?? req['path']).split('?')[0];
  const service = buildIdempotencyService(database as Db);
  const ref = {
    key,
    userId: String(req['authUser']?._id ?? req['ip']),
    scope: `${req['method']}:${path}`, // same key on another endpoint is a different request
  };
  const requestHash = service.hashRequest(req['body']);

  try {
    await service.lookup(ref, requestHash); // only checks for mismatch; replay is done by the controller
  } catch (error) {
    if (error instanceof RequestMismatchError) throw new ApiError(422, { message: error.message });
    if (error instanceof RequestInProgressError) throw new ApiError(409, { message: error.message });
    throw error;
  }

  req['idempotency'] = { ref, requestHash };
};