import { BaseEntity } from '@/modules/_shared/entity/base.entity';
import type { UpdateEntityData } from '@/modules/_shared/types/entity.type';

import type { IIdempotency } from './entity';

/** Fields that cannot be modified during updates. */
type IUpdateIdempotencyProtectedKeys = keyof Pick<
  IIdempotency,
  | '_id'
  | 'request_hash'
  | 'created_at'
  | 'expires_at'
>;

/** Fields that can be set to `null` to remove them during updates. */
type IUpdateIdempotencyNullableKeys = keyof Pick<
  IIdempotency,
  never
>;

/**
 * Data allowed when updating this entity.
 *
 * - Protected fields cannot be modified.
 * - Nullable fields accept `null` to remove the field.
 * - Remaining fields are optional.
 */
export type IUpdateIdempotency = UpdateEntityData<
  IIdempotency,
  IUpdateIdempotencyProtectedKeys,
  IUpdateIdempotencyNullableKeys
>;

/**
 * Entity representing example update data and providing data normalization.
 */
export class UpdateIdempotencyEntity extends BaseEntity<IUpdateIdempotency> {
  /**
   * Creates an example update entity and normalizes its data.
   *
   * @param data - Idempotency update data used to initialize the entity.
   */
  constructor(public data: IUpdateIdempotency) {
    super();

    this.data = this.normalize(this.data);
  }
}