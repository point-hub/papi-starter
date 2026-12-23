import { BaseEntity } from '@/modules/_shared/entity/base.entity';

/**
 * Audit log data structure.
 *
 * Represents a recorded operation performed on an entity,
 * including information about the actor, action, changes, and request metadata.
 */
export interface IAuditLog {
  /** Unique identifier of the audit log. */
  _id?: string

  /** Identifier used to group related operations into a single transaction or workflow. */
  operation_id?: string

  /** Type or name of the entity affected by the operation. */
  entity_type?: string

  /** Identifier of the affected entity. */
  entity_id?: string

  /** Human-readable reference of the affected entity. */
  entity_ref?: string

  /** Type of actor responsible for the operation, such as user or system. */
  actor_type?: string

  /** Identifier of the actor who performed the operation. */
  actor_id?: string

  /** Display name of the actor who performed the operation. */
  actor_name?: string

  /** Action performed on the entity, such as create, update, or delete. */
  action?: string

  /** Application module where the operation originated. */
  module?: string

  /** Explanation of the operation when initiated by the system. */
  system_reason?: string

  /** Explanation or reason provided by the user for the operation. */
  user_reason?: string

  /** Details describing the changes made to the entity. */
  changes?: {
    /** Summary of the fields affected by the operation. */
    summary?: {
      /** Names of the fields that were changed. */
      fields?: string[]

      /** Total number of fields affected by the operation. */
      count?: number
    }

    /** Before and after snapshots of the entity. */
    snapshot?: {
      /** Entity state before the operation. */
      before?: object

      /** Entity state after the operation. */
      after?: object
    }
  }

  /** Additional metadata about the request that triggered the operation. */
  metadata?: {
    /** IP address associated with the request. */
    ip?: string

    /** Device information associated with the request. */
    device?: {
      /** Device category, such as desktop, mobile, or tablet. */
      type?: string

      /** Device model name. */
      model?: string

      /** Device manufacturer or vendor. */
      vendor?: string
    }

    /** Browser information associated with the request. */
    browser?: {
      /** Browser category or type. */
      type?: string

      /** Browser name. */
      name?: string

      /** Browser version. */
      version?: string
    }

    /** Operating system information associated with the request. */
    os?: {
      /** Operating system name. */
      name?: string

      /** Operating system version. */
      version?: string
    }
  }

  /** Date and time when the audit log was created. */
  created_at?: Date
}

/**
 * Audit log entity.
 *
 * Encapsulates audit log data and applies base entity normalization
 * during initialization.
 */
export class AuditLogEntity extends BaseEntity<IAuditLog> {
  /**
   * Create an audit log entity.
   *
   * @param data - Audit log data to initialize the entity.
   */
  constructor(public data: IAuditLog) {
    super();

    this.data = this.normalize(this.data);
  }
}