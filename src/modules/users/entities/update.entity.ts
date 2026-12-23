import { BaseEntity } from '@/modules/_shared/entity/base.entity';
import type {
  Nullable,
  PartialNullable,
  UpdateEntityData,
} from '@/modules/_shared/types/entity.type';

import type {
  IUser,
  IUserEmailVerification,
  IUserPasswordRequest,
} from './entity';

// -----------------------------------------------------------------------------
// Nested update configuration
// -----------------------------------------------------------------------------

/** All nested fields are optional, and `null` removes the field. */
export type IUpdateUserPasswordRequest = PartialNullable<IUserPasswordRequest>;

/** Fields that cannot be modified during updates. */
type IUserEmailVerificationProtectedKeys = keyof Pick<
  IUserEmailVerification,
  never
>;

/** Fields that can be set to `null` to remove them during updates. */
type IUserEmailVerificationNullableKeys = keyof Pick<
  IUserEmailVerification,
  | 'code'
  | 'requested_at'
  | 'url'
  | 'verified_at'
>;

/** Defines the fields allowed during updates. */
export type IUpdateUserEmailVerification = UpdateEntityData<
  IUserEmailVerification,
  IUserEmailVerificationProtectedKeys,
  IUserEmailVerificationNullableKeys
>;

/** Defines nested fields that are updated independently. */
type IUserNestedKeys = {
  /** Partial update only. Removing the whole object is not allowed. */
  email_verifications: IUpdateUserEmailVerification[];

  /** Partial update, or `null` to remove the whole object. */
  request_password: Nullable<IUpdateUserPasswordRequest>;
};

// -----------------------------------------------------------------------------
// User update configuration
// -----------------------------------------------------------------------------

/** Fields that cannot be modified during updates. */
type IUserProtectedKeys = keyof Pick<
  IUser,
  | '_id'
  | 'created_at'
  | 'created_by_id'
>;

/** Fields that can be set to `null` to remove them during updates. */
type IUserNullableKeys = keyof Pick<
  IUser,
  | 'avatar_url'
  | 'notes'
>;

/**
 * Data allowed when updating this entity.
 *
 * - Protected fields cannot be modified.
 * - Nullable fields accept `null` to remove the field.
 * - Nested fields follow their respective update rules.
 * - Remaining fields are optional.
 */
export type IUpdateUser = UpdateEntityData<
  IUser,
  IUserProtectedKeys,
  IUserNullableKeys,
  IUserNestedKeys
>;

// -----------------------------------------------------------------------------
// Entity
// -----------------------------------------------------------------------------

/** Entity representing update user data. */
export class UpdateUserEntity extends BaseEntity<IUpdateUser> {
  constructor(public data: IUpdateUser) {
    super();

    this.data = this.normalize(this.data);
  }
}