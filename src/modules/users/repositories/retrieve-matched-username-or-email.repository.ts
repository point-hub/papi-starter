import { type IPagination, type IPipeline, MongoService } from '@point-hub/papi';
import type { AggregateOptions, Db } from 'mongodb';

import { USERS_MODULE } from '../constants';
import type { IRetrieveOutput } from './retrieve.repository';

/**
 * Defines the contract for retrieving a user by matching a username or email address.
 */
export interface IRetrieveMatchedUsernameOrEmailRepository {
  /**
   * Retrieve a user matching the provided username or email address.
   *
   * @param username_or_email - Username or email address to match.
   * @returns Matching user records and pagination metadata.
   */
  handle(username_or_email: string): Promise<IRetrieveManyOutput>
}

/**
 * Represents the response of retrieving matching user records.
 */
export interface IRetrieveManyOutput {
  /** Retrieved user records. */
  data: IRetrieveOutput[]

  /** Pagination metadata. */
  pagination: IPagination
}

/**
 * Repository for retrieving users by matching their username or email address.
 *
 * Performs a case-insensitive exact match against the `username_or_email` field
 * and projects the fields required by the retrieve response.
 */
export class RetrieveMatchedUsernameOrEmailRepository implements IRetrieveMatchedUsernameOrEmailRepository {
  /**
   * Creates a new retrieve-matched-username-or-email repository instance.
   *
   * @param database - MongoDB database instance.
   * @param options - Default MongoDB aggregation options.
   */
  constructor(
    public database: Db,
    public options?: AggregateOptions,
  ) { }

  /**
   * Retrieves user records matching the provided username or email address.
   *
   * Applies a case-insensitive exact-match filter and projects the selected
   * user fields in the aggregation pipeline.
   *
   * @param username_or_email - Username or email address to match.
   * @returns Matching user records and pagination metadata.
   */
  async handle(username_or_email: string): Promise<IRetrieveManyOutput> {
    const mongoService = new MongoService(this.database);
    const pipeline: IPipeline[] = [
      ...this.pipeFilter(username_or_email),
    ];

    return await mongoService.retrievePaginated<IRetrieveOutput>(USERS_MODULE.COLLECTION, pipeline, {
      afterPagination: [
        ...this.pipeProject(),
      ],
      aggregateOptions: {
        ...this.options,
      },
    });
  }

  /**
   * Builds an aggregation filter for an exact, case-insensitive match
   * against the `username_or_email` field.
   *
   * @param username_or_email - Username or email address to match.
   * @returns Aggregation pipeline containing the matching filter.
   */
  private pipeFilter(username_or_email: string): IPipeline[] {
    return [
      {
        filter: {
          username_or_email: {
            $regex: `^${username_or_email}$`,
            $options: 'i',
          },
        },
      },
    ];
  }

  /**
   * Builds the aggregation projection stage.
   *
   * Includes only the user fields required by the retrieve response.
   *
   * @returns Aggregation pipeline containing the projection stage.
   */
  private pipeProject(): IPipeline[] {
    return [
      {
        $project: {
          _id: 1,
          name: 1,
          username: 1,
          email: 1,
          created_at: 1,
        },
      },
    ];
  }
}