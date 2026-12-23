import { BaseEntity } from '@/modules/_shared/entity/base.entity';

/**
 * Represents a user's email verification information.
 */
export interface IUserEmailVerification {
  /** Email address of the user. */
  email: string;

  /** Verification code sent to the user's email. */
  code: string;

  /** URL used to verify the user's email address. */
  url: string;

  /** Date and time when the verification was requested. */
  requested_at: Date;

  /** Indicates whether the email address has been verified. */
  is_verified: boolean;

  /** Date and time when the email address was verified. */
  verified_at?: Date;
}

/**
 * Represents a user's password reset request information.
 */
export interface IUserPasswordRequest {
  /** Date and time when the password reset was requested. */
  requested_at?: Date;

  /** Password reset verification code. */
  code?: string;

  /** URL used to reset the user's password. */
  url?: string;
}

/**
 * Represents a user document stored in the database.
 */
export interface IUser {
  /** Unique identifier of the user. */
  _id: string;

  /** Identifier of the user's assigned role. */
  role_id?: string;

  /** Full name of the user. */
  name: string;

  /** Unique username of the user. */
  username: string;

  /** Email address of the user. */
  email: string;

  /** Indicates whether the email address has been verified. */
  is_verified: boolean;

  /** URL of the user's profile avatar. */
  avatar_url?: string;

  /** Additional notes about the user. */
  notes?: string;

  /** Hashed password of the user. */
  password: string;

  /** Email verification information for the current email address. */
  email_verifications?: IUserEmailVerification[];

  /** Password reset request information. */
  request_password?: IUserPasswordRequest;

  /** Indicates whether the user is archived. */
  is_archived?: boolean;

  /** Identifier of the user who created this record. */
  created_by_id?: string;

  /** Date and time when the user record was created. */
  created_at: Date;

  /** Identifier of the user who updated this record. */
  updated_by_id?: string;

  /** Date and time when the user record was updated. */
  updated_at: Date;
}

/**
 * Represents the authenticated user information available in the application.
 */
export interface IAuthUser {
  /** Unique identifier of the authenticated user. */
  _id: string;

  /** Full name of the authenticated user. */
  name: string;

  /** Username of the authenticated user. */
  username: string;

  /** Email address of the authenticated user. */
  email: string;

  /** Role and associated permissions of the authenticated user. */
  role?: {
    /** Unique identifier of the role. */
    _id: string;

    /** Display name of the role. */
    name: string;

    /** List of permissions granted to the role. */
    permissions: string[];
  };
}

/**
 * Represents a lightweight user reference for related documents.
 */
export interface IUserReference {
  /** Unique identifier of the referenced user. */
  _id: string;

  /** Full name of the referenced user. */
  name: string;

  /** Username of the referenced user. */
  username: string;

  /** Email address of the referenced user. */
  email: string;
}

/**
 * Entity representing a user and providing data normalization.
 */
export class UserEntity extends BaseEntity<IUser> {
  /**
   * Creates a user entity and normalizes its data.
   *
   * @param data - User data used to initialize the entity.
   */
  constructor(public data: IUser) {
    super();

    this.data = this.normalize(this.data);
  }
}