import { BaseEntity } from '@/modules/_shared/entity/base.entity';

/**
 * Represents a role document stored in the roles collection.
 */
export interface IRole {
  /** Unique role identifier. */
  _id?: string;

  /** Role name. */
  name?: string;

  /** Additional notes about the role. */
  notes?: string;

  /** Permissions assigned to the role. */
  permissions?: string[];

  /** Indicates whether the role is archived. */
  is_archived?: boolean;

  /** Identifier of the user who created the role. */
  created_by_id?: string;

  /** Date and time when the role was created. */
  created_at?: Date;

  /** Identifier of the user who updated the role. */
  updated_by_id?: string;

  /** Date and time when the role was updated. */
  updated_at?: Date;
}

/**
 * Represents a role entity with normalized document data.
 *
 * Extends {@link BaseEntity} to provide shared entity functionality.
 */
export class RoleEntity extends BaseEntity<IRole> {
  /**
   * Creates a role entity and normalizes its data.
   *
   * @param data - Role document data.
   */
  constructor(public data: IRole) {
    super();

    this.data = this.normalize(this.data);
  }
}
