import { BaseEntity } from '@/modules/_shared/entity/base.entity';
/**
 * Represents a permission document stored in the permissions collection.
 */
export interface IPermission {
  /** Unique permission identifier. */
  _id?: string;

  /** Permission name. */
  name?: string;

  /** Date and time when the permission was created. */
  created_at?: Date;
}
/**
 * Represents a permission entity with normalized document data.
 *
 * Extends {@link BaseEntity} to provide shared entity functionality.
 */
export class PermissionEntity extends BaseEntity<IPermission> {
  /**
   * Creates a permission entity and normalizes its data.
   *
   * @param data - Permission document data.
   */
  constructor(public data: IPermission) {
    super();

    this.data = this.normalize(this.data);
  }
}
