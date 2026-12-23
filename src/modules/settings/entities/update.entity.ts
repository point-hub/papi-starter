import { BaseEntity } from '@/modules/_shared/entity/base.entity';
import type { UpdateEntityData } from '@/modules/_shared/types/entity.type';

import type { ISetting } from './entity';

/** Fields that cannot be modified during updates. */
type ISettingProtectedKeys = keyof Pick<
  ISetting,
  | '_id'
  | 'user_id'
  | 'created_at'
  | 'created_by_id'
>;

/** Fields that can be set to `null` to remove them during updates. */
type ISettingNullableKeys = keyof Pick<
  ISetting,
  never
>;

/**
 * Data allowed when updating settings.
 *
 * - Protected fields cannot be modified.
 * - Nullable fields accept `null` to remove them during updates.
 * - Remaining fields are optional.
 */
export type IUpdateSetting = UpdateEntityData<
  ISetting,
  ISettingProtectedKeys,
  ISettingNullableKeys
>;

/**
 * Entity representing settings update data and providing data normalization.
 */
export class UpdateSettingEntity extends BaseEntity<IUpdateSetting> {
  /**
   * Creates a settings update entity and normalizes its data.
   *
   * @param data - Settings update data used to initialize the entity.
   */
  constructor(public data: IUpdateSetting) {
    super();

    this.data = this.normalize(this.data);
  }
}