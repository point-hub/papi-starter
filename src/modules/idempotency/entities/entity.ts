import { BaseEntity } from '@/modules/_shared/entity/base.entity';

/** Response stored for a completed request, replayed on duplicates. */
export interface IStoredResponse {
  /** HTTP status code of the original response. */
  status: number

  /** Body of the original response. */
  body?: unknown
}

/**
 * Audit log data structure.
 *
 * Represents a recorded operation performed on an entity,
 * including information about the actor, action, changes, and request metadata.
 */
export interface IIdempotency {
  /** Composite ID: `userId:scope:key`. */
  _id?: string

  /** Hash of the request body, used to detect a key reused with a different payload. */
  request_hash?: string

  /** When the key was first claimed. */
  created_at?: Date

  /** When the key expires. Removed automatically by the TTL index. */
  expires_at?: Date

  /** Original response, saved when the request completes. */
  response?: IStoredResponse
}

/**
 * Audit log entity.
 *
 * Encapsulates idempotency data and applies base entity normalization
 * during initialization.
 */
export class IdempotencyEntity extends BaseEntity<IIdempotency> {
  /**
   * Create an idempotency entity.
   *
   * @param data - Audit log data to initialize the entity.
   */
  constructor(public data: IIdempotency) {
    super();

    this.data = this.normalize(this.data);
  }
}