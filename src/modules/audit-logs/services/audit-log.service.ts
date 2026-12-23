import { randomUUIDv7 } from 'bun';
import type { Db } from 'mongodb';

import { CreateAuditLogEntity } from '../entities/create.entity';
import { CreateRepository } from '../repositories/create.repository';
import { CreateManyRepository } from '../repositories/create-many.repository';


/**
 * Input data for creating an audit log entry.
 */
export interface IData {
  _id?: string
  operation_id: string
  entity_type: string
  entity_id: string
  entity_ref: string
  actor_type: string
  actor_id?: string
  actor_name?: string
  action: string
  module: string
  system_reason?: string
  user_reason?: string
  changes?: {
    summary: {
      fields: string[]
      count: number
    }
    snapshot: {
      before: object
      after: object
    }
  }
  metadata?: {
    ip?: string
    device?: {
      type?: string
      model?: string
      vendor?: string
    }
    browser?: {
      type?: string
      name?: string
      version?: string
    }
    os?: {
      name?: string
      version?: string
    }
  }
  created_at: Date
}

/**
 * Response returned after creating a single audit log entry.
 */
export interface ICreateResponse {
  /** ID of the inserted audit log entry. */
  inserted_id: string
}

/**
 * Response returned after creating multiple audit log entries.
 */
export interface ICreateManyResponse {
  /** IDs of the inserted audit log entries. */
  inserted_ids: string[]

  /** Number of successfully inserted audit log entries. */
  inserted_count: number
}

/**
 * Result of comparing two object states.
 *
 * Contains a summary of changed fields and flattened snapshots
 * of the before and after states.
 *
 * @template T - Object type being compared.
 */
export interface IBuildChangesResult<T = Record<string, unknown>> {
  summary: {
    /** List of changed field paths using dot notation. */
    fields: string[]

    /** Total number of changed fields. */
    count: number
  }
  snapshot: {
    /** Flattened state before the changes. */
    before: Partial<T>

    /** Flattened state after the changes. */
    after: Partial<T>
  }
}

/**
 * Contract for audit log operations.
 */
export interface IAuditLogService {
  /**
   * Creates a single audit log entry.
   *
   * @param data - Audit log data.
   * @returns The ID of the inserted audit log entry.
   */
  log(data: IData): Promise<ICreateResponse>

  /**
   * Creates multiple audit log entries.
   *
   * @param data - Array of audit log data.
   * @returns The inserted IDs and total number of inserted entries.
   */
  logs(data: IData[]): Promise<ICreateManyResponse>

  /**
   * Generates a unique operation ID for grouping related audit log entries.
   *
   * @returns A UUIDv7 operation ID.
   */
  generateOperationId(): string

  /**
   * Compares two object states and builds an audit change summary.
   *
   * Nested plain objects are flattened using dot notation.
   * Changed fields can be excluded from comparison or redacted
   * in the response snapshots.
   *
   * @template T - Object type being compared.
   * @param before - Object state before the changes.
   * @param after - Object state after the changes.
   * @param options - Options for ignoring and redacting fields.
   * @param options.ignoreFields - Field paths to exclude from comparison.
   * @param options.redactFields - Field paths to redact in snapshots.
   * @param options.redactValue - Replacement value for redacted fields.
   * @returns Change summary and before/after snapshots.
   */
  buildChanges<T extends object>(
    before: Partial<T>,
    after: Partial<T>,
    options?: {
      ignoreFields?: readonly string[]
      redactFields?: readonly string[]
      redactValue?: unknown
    },
  ): IBuildChangesResult<T>

  /**
   * Merges defined properties from a patch into a base object.
   *
   * Properties with undefined values are ignored.
   * Other values, including null, are applied.
   *
   * @template T - Object type being merged.
   * @param base - Original object.
   * @param patch - Partial object containing updated properties.
   * @returns A new object containing the merged properties.
   */
  mergeDefined<TBase extends object, TPatch extends object>(
    base: TBase,
    patch: TPatch,
  ): TBase
}

/**
 * Service for creating and managing audit log entries.
 *
 * Provides single and bulk insertion, operation ID generation,
 * change tracking, and object merging utilities.
 */
export class AuditLogService implements IAuditLogService {
  private createRepository;
  private createManyRepository;

  /**
   * Creates an audit log service instance.
   *
   * @param database - MongoDB database instance.
   * @param options - Default MongoDB insertion options.
   */
  constructor(
    public database: Db,
    public options?: Record<string, unknown>,
  ) {
    this.createRepository = new CreateRepository(this.database, this.options);
    this.createManyRepository = new CreateManyRepository(this.database, this.options);
  }

  /**
   * Checks whether a value is a plain object.
   *
   * Excludes null, arrays, and special objects such as Date,
   * Map, Set, and RegExp.
   *
   * @param value - Value to check.
   * @returns True if the value is a plain object.
   */
  private isPlainObject(value: unknown): value is Record<string, unknown> {
    if (typeof value !== 'object' || value === null) return false;

    // Exclude arrays.
    if (Array.isArray(value)) return false;

    // Exclude special objects (Date, Map, Set, RegExp, etc.).
    if (
      value instanceof Date ||
      value instanceof Map ||
      value instanceof Set ||
      value instanceof RegExp
    ) {
      return false;
    }

    // Only plain object literals or objects created with `new Object()`.
    return Object.getPrototypeOf(value) === Object.prototype;
  }

  /**
   * Flattens a nested plain object into a single-level object.
   *
   * Nested property paths are represented using dot notation.
   * Non-plain-object values are preserved as leaf values.
   *
   * @param obj - Object to flatten.
   * @param prefix - Current property path prefix.
   * @param response - Accumulator for flattened properties.
   * @returns Flattened object.
   */
  private flattenObject(
    obj: Record<string, unknown>,
    prefix = '',
    response: Record<string, unknown> = {},
  ): Record<string, unknown> {
    for (const [key, value] of Object.entries(obj)) {
      const path = prefix ? `${prefix}.${key}` : key;

      if (this.isPlainObject(value)) {
        this.flattenObject(value, path, response);
      } else {
        response[path] = value;
      }
    }

    return response;
  }

  /**
   * Creates a single audit log entry.
   *
   * Applies default MongoDB insertion options, which can be overridden
   * by the options supplied to this method.
   *
   * @param data - Audit log data.
   * @returns The ID of the inserted audit log entry.
   */
  async log(data: IData): Promise<ICreateResponse> {
    const createAuditLogEntity = new CreateAuditLogEntity({
      operation_id: data.operation_id,
      entity_type: data.entity_type,
      entity_id: data.entity_id,
      entity_ref: data.entity_ref,
      actor_type: data.actor_type,
      actor_id: data.actor_id,
      actor_name: data.actor_name,
      action: data.action,
      module: data.module,
      system_reason: data.system_reason,
      user_reason: data.user_reason,
      changes: data.changes,
      metadata: data.metadata,
      created_at: data.created_at,
    });

    const response = await this.createRepository.handle(createAuditLogEntity.data);

    return {
      inserted_id: response.inserted_id,
    };
  }

  /**
   * Creates multiple audit log entries in a single bulk operation.
   *
   * Applies default MongoDB insertion options, which can be overridden
   * by the options supplied to this method.
   *
   * @param data - Array of audit log data.
   * @param options - Additional MongoDB bulk write options.
   * @returns The inserted IDs and total number of inserted entries.
   */
  async logs(data: IData[]): Promise<ICreateManyResponse> {
    const documents = data.map(item => ({
      operation_id: item.operation_id,
      entity_type: item.entity_type,
      entity_id: item.entity_id,
      entity_ref: item.entity_ref,
      actor_type: item.actor_type,
      actor_id: item.actor_id,
      actor_name: item.actor_name,
      action: item.action,
      module: item.module,
      system_reason: item.system_reason,
      user_reason: item.user_reason,
      changes: item.changes,
      metadata: item.metadata,
      created_at: item.created_at,
    }));

    const response = await this.createManyRepository.handle(documents);

    return {
      inserted_ids: response.inserted_ids,
      inserted_count: response.inserted_count,
    };
  }

  /**
   * Generates a unique operation ID.
   *
   * Uses UUIDv7, which includes a time-ordered component.
   *
   * @returns A UUIDv7 operation ID.
   */
  generateOperationId(): string {
    return randomUUIDv7();
  }

  /**
   * Builds a change summary by comparing two object states.
   *
   * Nested plain objects are flattened before comparison.
   * Ignored fields are excluded from the comparison, while redacted
   * fields are replaced in the returned snapshots.
   *
   * @template T - Object type being compared.
   * @param before - Object state before the changes.
   * @param after - Object state after the changes.
   * @param options - Options for ignoring and redacting fields.
   * @param options.ignoreFields - Field paths to exclude from comparison.
   * @param options.redactFields - Field paths to redact in snapshots.
   * @param options.redactValue - Replacement value for redacted fields.
   * @returns Change summary and flattened before/after snapshots.
   */

  /**
   * Builds a change summary by comparing two object states.
   *
   * Nested plain objects are flattened before comparison.
   * All changed fields are recorded, including system-managed fields.
   * Redacted fields are replaced only in the returned snapshots.
   *
   * @template T - Object type being compared.
   * @param before - Object state before the changes.
   * @param after - Object state after the changes.
   * @param options - Options for redacting fields.
   * @param options.redactFields - Field paths to redact in snapshots.
   * @param options.redactValue - Replacement value for redacted fields.
   * @returns Change summary and flattened before/after snapshots.
   */
  buildChanges<T extends object>(
    before: Partial<T>,
    after: Partial<T>,
    options?: {
      redactFields?: readonly string[];
      redactValue?: unknown;
    },
  ): IBuildChangesResult<T> {
    const redact = new Set(options?.redactFields ?? []);
    const redactValue = options?.redactValue ?? '[REDACTED]';

    const flatBefore = this.isPlainObject(before)
      ? this.flattenObject(before as Record<string, unknown>)
      : {};

    const flatAfter = this.isPlainObject(after)
      ? this.flattenObject(after as Record<string, unknown>)
      : {};

    const allKeys = new Set([
      ...Object.keys(flatBefore),
      ...Object.keys(flatAfter),
    ]);

    const normalizeValue = (value: unknown): unknown => {
      if (value instanceof Date) {
        return value.getTime();
      }

      if (Array.isArray(value)) {
        return value.map(normalizeValue);
      }

      if (this.isPlainObject(value)) {
        return Object.fromEntries(
          Object.entries(value)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([key, item]) => [key, normalizeValue(item)]),
        );
      }

      return value;
    };

    const isEqual = (a: unknown, b: unknown): boolean => {
      return JSON.stringify(normalizeValue(a)) ===
        JSON.stringify(normalizeValue(b));
    };

    const changedFields: string[] = [];

    for (const key of allKeys) {
      if (!isEqual(flatBefore[key], flatAfter[key])) {
        changedFields.push(key);
      }
    }

    const redactSnapshot = (
      flat: Record<string, unknown>,
    ): Record<string, unknown> => {
      const response = { ...flat };

      for (const key of redact) {
        if (key in response) {
          response[key] = redactValue;
        }
      }

      return response;
    };

    return {
      summary: {
        fields: changedFields,
        count: changedFields.length,
      },
      snapshot: {
        before: redactSnapshot(flatBefore) as Partial<T>,
        after: redactSnapshot(flatAfter) as Partial<T>,
      },
    };
  }


  /**
   * Merges defined properties from a patch into a base object.
   *
   * Creates a shallow copy of the base object and applies only
   * properties whose values are not undefined.
   *
   * @template T - Object type being merged.
   * @param base - Original object.
   * @param patch - Partial object containing updated properties.
   * @returns A new object containing the merged properties.
   */
  mergeDefined<TBase extends object, TPatch extends object>(
    base: TBase,
    patch: TPatch,
  ): TBase {
    const response = { ...base } as Record<string, unknown>;

    for (const [key, value] of Object.entries(patch)) {
      if (value !== undefined) {
        response[key] = value;
      }
    }

    return response as TBase;
  }
}