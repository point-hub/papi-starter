import { BaseEntity } from '@/modules/_shared/entity/base.entity';
import type { UpdateEntityData } from '@/modules/_shared/types/entity.type';

import type { IRole } from './entity';

/** Fields that cannot be modified during updates. */
type IRoleProtectedKeys = keyof Pick<
  IRole,
  | '_id'
  | 'created_at'
  | 'created_by_id'
>;

/** Fields that can be set to `null` to remove them during updates. */
type IRoleNullableKeys = keyof Pick<
  IRole,
  never
>;

/**
 * Data allowed when updating this entity.
 *
 * - Protected fields cannot be modified.
 * - Nullable fields accept `null` to remove the field.
 * - Remaining fields are optional.
 */
export type IUpdateRole = UpdateEntityData<
  IRole,
  IRoleProtectedKeys,
  IRoleNullableKeys
>;

/**
 * Entity representing example update data and providing data normalization.
 */
export class UpdateRoleEntity extends BaseEntity<IUpdateRole> {
  /**
   * Creates an example update entity and normalizes its data.
   *
   * @param data - Role update data used to initialize the entity.
   */
  constructor(public data: IUpdateRole) {
    super();

    this.data = this.normalize(this.data);
  }
}