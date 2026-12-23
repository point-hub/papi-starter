import { type IPagination, type IPipeline, MongoService } from '@point-hub/papi';
import type { AggregateOptions, Db } from 'mongodb';

import { USERS_MODULE } from '../constants';
import type { IRetrieveOutput } from './retrieve.repository';

/**
 * Defines the contract for retrieving users by matching their username.
 */
export interface IRetrieveMatchedUsernameRepository {
  /**
   * Retrieve users matching the provided username.
   *
   * @param username - Username to match.
   * @returns Matching user records and pagination metadata.
   */
  handle(username: string): Promise<IRetrieveManyOutput>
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
 * Repository for retrieving users by matching their username.
 *
 * Performs a case-insensitive exact match against the `username` field
 * and projects the fields required by the retrieve response.
 */
export class RetrieveMatchedUsernameRepository implements IRetrieveMatchedUsernameRepository {
  /**
   * Creates a new retrieve-matched-username repository instance.
   *
   * @param database - MongoDB database instance.
   * @param options - Default MongoDB aggregation options.
   */
  constructor(
    public database: Db,
    public options?: AggregateOptions,
  ) { }

  /**
   * Retrieves user records matching the provided username.
   *
   * Applies a case-insensitive exact-match filter and projects the selected
   * user fields in the aggregation pipeline.
   *
   * @param username - Username to match.
   * @returns Matching user records and pagination metadata.
   */
  async handle(username: string): Promise<IRetrieveManyOutput> {
    const mongoService = new MongoService(this.database);
    const pipeline: IPipeline[] = [
      ...this.pipeFilter(username),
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
   * against the `username` field.
   *
   * @param username - Username to match.
   * @returns Aggregation pipeline containing the username filter.
   */
  private pipeFilter(username: string): IPipeline[] {
    return [
      {
        filter: {
          username: {
            $regex: `^${username}$`,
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