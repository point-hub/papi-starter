import { createHash } from 'node:crypto';

import type { Db } from 'mongodb';

import type { IIdempotency, IStoredResponse } from '../entities/entity';
import { DuplicateRequestError, isDuplicateKeyError, RequestInProgressError, RequestMismatchError } from '../errors';
import { CreateRepository, type ICreateRepository } from '../repositories/create.repository';
import { type IReleaseRepository, ReleaseRepository } from '../repositories/release.repository';
import { type IRetrieveRepository, RetrieveRepository } from '../repositories/retrieve.repository';
import { type IUpdateRepository, UpdateRepository } from '../repositories/update.repository';

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;

/** Identifies a single idempotent request. */
export interface IIdempotencyRef {
  /** Key sent by the client (`Idempotency-Key` header). */
  key: string
  /** ID of the authenticated user (or IP for unauthenticated routes). */
  userId: string
  /** Operation name, e.g. `POST:/v1/roles`. */
  scope: string
}

export interface IIdempotencyService {
  hashRequest(body: unknown): string
  claim(ref: IIdempotencyRef, requestHash: string): Promise<void>
  complete(ref: IIdempotencyRef, response: IStoredResponse): Promise<void>
  lookup(ref: IIdempotencyRef, requestHash: string): Promise<IStoredResponse | null>
}

export interface IIdempotencyServiceDeps {
  createRepository: ICreateRepository
  retrieveRepository: IRetrieveRepository
  updateRepository: IUpdateRepository
  releaseRepository: IReleaseRepository
  /** Key lifetime in milliseconds. Defaults to 24 hours. */
  ttlMs?: number
}

/**
 * Prevents the same request from being processed twice.
 *
 * `claim` and `complete` must use repositories bound to the business
 * transaction session, so the key and the data commit or roll back together.
 * `lookup` can use repositories without a session.
 */
export class IdempotencyService implements IIdempotencyService {
  private readonly ttlMs: number;

  constructor(private readonly deps: IIdempotencyServiceDeps) {
    this.ttlMs = deps.ttlMs ?? DEFAULT_TTL_MS;
  }

  /** Composite id: `userId:scope:key`. */
  private id({ userId, scope, key }: IIdempotencyRef): string {
    return `${userId}:${scope}:${key}`;
  }

  /** SHA-256 hex digest of the request body (matches the schema pattern). */
  hashRequest(body: unknown): string {
    return createHash('sha256').update(JSON.stringify(body ?? {})).digest('hex');
  }

  /**
   * Claims a key. Call as the first step inside the transaction.
   *
   * @throws {DuplicateRequestError} If the key was already claimed.
   */
  async claim(ref: IIdempotencyRef, requestHash: string): Promise<void> {
    const now = Date.now();
    const doc: IIdempotency = {
      _id: this.id(ref),
      request_hash: requestHash,
      created_at: new Date(now),
      expires_at: new Date(now + this.ttlMs),
    };

    try {
      await this.deps.createRepository.handle(doc);
    } catch (error) {
      if (isDuplicateKeyError(error)) throw new DuplicateRequestError();
      throw error;
    }
  }

  /** Stores the response. Call as the last step inside the same transaction. */
  async complete(ref: IIdempotencyRef, response: IStoredResponse): Promise<void> {
    await this.deps.updateRepository.handle(this.id(ref), { response });
  }

  /**
   * Frees a claim that never completed so the client can retry with the same key.
   * Does nothing if the record already has a response.
   */
  async release(ref: IIdempotencyRef, requestHash: string): Promise<void> {
    await this.deps.releaseRepository.handle(this.id(ref), requestHash);
  }

  /**
   * Finds a previous request with this key.
   *
   * @returns The stored response to replay, or null if the key was never used.
   * @throws {RequestMismatchError} Same key, different body.
   * @throws {RequestInProgressError} Key exists without a stored response.
   */
  async lookup(ref: IIdempotencyRef, requestHash: string): Promise<IStoredResponse | null> {
    const existing = (await this.deps.retrieveRepository.handle(this.id(ref))) as IIdempotency | null;
    if (!existing) return null;
    if (existing.request_hash !== requestHash) throw new RequestMismatchError();
    if (!existing.response) throw new RequestInProgressError();
    return existing.response as IStoredResponse;
  }
}

/**
 * Builds the service for one request.
 *
 * Pass `{ session }` inside a transaction so `claim` and `complete` join it.
 * Without a session, use it for `lookup` and `hashRequest` only.
 */
export const buildIdempotencyService = (
  database: Db,
  options?: Record<string, unknown>,
  ttlMs?: number,
): IdempotencyService =>
  new IdempotencyService({
    createRepository: new CreateRepository(database, options),
    retrieveRepository: new RetrieveRepository(database, options),
    updateRepository: new UpdateRepository(database, options),
    releaseRepository: new ReleaseRepository(database, options),
    ttlMs,
  });