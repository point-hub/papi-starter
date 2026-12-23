import { BaseEntity } from '@/modules/_shared/entity/base.entity';
import type { UpdateEntityData } from '@/modules/_shared/types/entity.type';

import type { IExample } from './entity';

/** Fields that cannot be modified during updates. */
type IExampleProtectedKeys = keyof Pick<
  IExample,
  | '_id'
  | 'created_at'
  | 'created_by_id'
>;

/** Fields that can be set to `null` to remove them during updates. */
type IExampleNullableKeys = keyof Pick<
  IExample,
  | 'age'
  | 'notes'
  | 'optional_unique'
  | 'optional_composite_unique_1'
  | 'optional_composite_unique_2'
>;

/**
 * Data allowed when updating this entity.
 *
 * - Protected fields cannot be modified.
 * - Nullable fields accept `null` to remove the field.
 * - Remaining fields are optional.
 */
export type IUpdateExample = UpdateEntityData<
  IExample,
  IExampleProtectedKeys,
  IExampleNullableKeys
>;

/**
 * Entity representing example update data and providing data normalization.
 */
export class UpdateExampleEntity extends BaseEntity<IUpdateExample> {
  /**
   * Creates an example update entity and normalizes its data.
   *
   * @param data - Example update data used to initialize the entity.
   */
  constructor(public data: IUpdateExample) {
    super();

    this.data = this.normalize(this.data);
  }
}