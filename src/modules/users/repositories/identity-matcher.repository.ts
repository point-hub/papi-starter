import { type IPagination, type IPipeline, MongoService } from '@point-hub/papi';
import type { AggregateOptions, Db } from 'mongodb';

import { USERS_MODULE } from '../constants';
import { type IRetrieveOutput } from './retrieve.repository';

/**
 * Contract for matching a user by username or email.
 */
export interface IIdentityMatcherRepository {
  /**
   * Find a user matching the specified username or email.
   *
   * @param username_or_email - Username or email address to match.
   * @returns Matching user data with pagination metadata, or `null` if no response is returned.
   */
  handle(username_or_email: string): Promise<IIdentityMatcherOutput | null>
}

/**
 * Output returned by the identity matcher repository.
 */
export interface IIdentityMatcherOutput {
  /** Matched user records. */
  data: IRetrieveOutput[]
  /** Pagination metadata for the matched records. */
  pagination: IPagination
}

/**
 * Repository for finding users by username or email.
 *
 * Uses MongoDB aggregation to match user identities and retrieve
 * related creator and role information.
 */
export class IdentityMatcherRepository implements IIdentityMatcherRepository {
  /**
   * Create an identity matcher repository.
   *
   * @param database - MongoDB database instance.
   * @param options - Default MongoDB aggregation options.
   */
  constructor(
    public database: Db,
    public options?: AggregateOptions,
  ) { }

  /**
   * Find a user by username or email.
   *
   * Matches either the username or email field and limits the response
   * to one record. Joins creator and role information after pagination.
   *
   * @param username_or_email - Username or email address to match.
   * @returns Matching user data with pagination metadata, or `null` if no response is returned.
   */
  async handle(username_or_email: string): Promise<IIdentityMatcherOutput | null> {
    const mongoService = new MongoService(this.database);

    const pipeline: IPipeline[] = [
      {
        $match: {
          $or: [
            { username: { $eq: username_or_email } },
            { email: { $eq: username_or_email } },
          ],
        },
      },
    ];

    return await mongoService.retrievePaginated<IRetrieveOutput>(USERS_MODULE.COLLECTION, pipeline, {
      page: 1,
      pageSize: 1,
      afterPagination: [
        ...this.pipeJoinUser('created_by'),
        ...this.pipeJoinRole(),
      ],
      aggregateOptions: {
        ...this.options,
      },
    });
  }

  /**
   * Builds aggregation stages to join role information from the roles collection.
   *
   * Uses `role_id` to find the corresponding role and includes its
   * ID, code, name, and permissions in the `role` field.
   *
   * Preserves the document when no matching role is found.
   *
   * @returns MongoDB lookup and unwind stages.
   */
  private pipeJoinRole(): IPipeline[] {
    return [
      {
        $lookup: {
          from: 'roles',
          let: { roleId: '$role_id' },
          pipeline: [
            { $match: { $expr: { $eq: ['$_id', '$$roleId'] } } },
            {
              $project: {
                _id: 1,
                code: 1,
                name: 1,
                permissions: 1,
              },
            },
          ],
          as: 'role',
        },
      },
      {
        $unwind: {
          path: '$role',
          preserveNullAndEmptyArrays: true,
        },
      },
    ];
  }

  /**
   * Builds aggregation stages to join user information from the users collection.
   *
   * Uses the specified field to find the corresponding user and includes their
   * ID, name, username, and email in the response field.
   *
   * Preserves the document when no matching user is found.
   *
   * @param field - User reference field name (e.g. `created_by`, `updated_by`).
   * @returns MongoDB lookup and unwind stages.
   */
  private pipeJoinUser(field: 'created_by' | 'updated_by'): IPipeline[] {
    return [
      {
        $lookup: {
          from: 'users',
          let: { userId: `$${field}_id` },
          pipeline: [
            { $match: { $expr: { $eq: ['$_id', '$$userId'] } } },
            {
              $project: {
                _id: 1,
                name: 1,
                username: 1,
                email: 1,
              },
            },
          ],
          as: field,
        },
      },
      {
        $unwind: {
          path: `$${field}`,
          preserveNullAndEmptyArrays: true,
        },
      },
    ];
  }
}