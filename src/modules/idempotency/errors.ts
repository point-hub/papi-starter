/** The idempotency key was already claimed by a committed request. */
export class DuplicateRequestError extends Error {
  constructor() {
    super('Duplicate request');
  }
}

/** The same key was reused with a different request body. */
export class RequestMismatchError extends Error {
  constructor() {
    super('Idempotency-Key reused with a different request');
  }
}

/** The key exists but has no stored response (should not happen, safety net). */
export class RequestInProgressError extends Error {
  constructor() {
    super('Request still in progress');
  }
}

export const isDuplicateKeyError = (error: unknown): boolean =>
  (error as { code?: number })?.code === 11000;