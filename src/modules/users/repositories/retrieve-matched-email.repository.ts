import { type IPagination, type IPipeline, MongoService } from '@point-hub/papi';
import type { AggregateOptions, Db } from 'mongodb';

import { USERS_MODULE } from '../constants';
import type { IRetrieveOutput } from './retrieve.repository';

/**
 * Defines the contract for retrieving users by matching their email address.
 */
export interface IRetrieveMatchedEmailRepository {
  /**
   * Retrieve users matching the provided email address.
   *
   * @param email - Email address to match.
   * @returns Matching user records and pagination metadata.
   */
  handle(email: string): Promise<IRetrieveManyOutput>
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
 * Repository for retrieving users by matching their email address.
 *
 * Performs a case-insensitive exact match against the `email` field
 * and projects the fields required by the retrieve response.
 */
export class RetrieveMatchedEmailRepository implements IRetrieveMatchedEmailRepository {
  /**
   * Creates a new retrieve-matched-email repository instance.
   *
   * @param database - MongoDB database instance.
   * @param options - Default MongoDB aggregation options.
   */
  constructor(
    public database: Db,
    public options?: AggregateOptions,
  ) { }

  /**
   * Retrieves user records matching the provided email address.
   *
   * Applies a case-insensitive exact-match filter and projects the selected
   * user fields in the aggregation pipeline.
   *
   * @param email - Email address to match.
   * @returns Matching user records and pagination metadata.
   */
  async handle(email: string): Promise<IRetrieveManyOutput> {
    const mongoService = new MongoService(this.database);
    const pipeline: IPipeline[] = [
      ...this.pipeFilter(email),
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
   * against the `email` field.
   *
   * @param email - Email address to match.
   * @returns Aggregation pipeline containing the email filter.
   */
  private pipeFilter(email: string): IPipeline[] {
    return [
      {
        filter: {
          email: {
            $regex: `^${email}$`,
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