import { type IPipeline, MongoQueryBuilder } from '@point-hub/papi';
import { type Db, type FindOneOptions } from 'mongodb';

import { IDEMPOTENCY_MODULE } from '../constants';
import type { IIdempotency } from '../entities/entity';

/**
 * Repository contract for retrieving a single record.
 */
export interface IRetrieveRepository {
  /**
   * Retrieves a record by its ID.
   *
   * @param _id - Activity log ID.
   * @returns The record if found, otherwise null.
   */
  handle(_id: string): Promise<IRetrieveOutput | null>
}

/**
 * Represents the formatted output of a retrieved record.
 */
export type IRetrieveOutput = IIdempotency

/**
 * Repository for retrieving a single record.
 *
 * Uses MongoDB aggregation to retrieve the record,
 * join the associated user information, and format the output.
 */
export class RetrieveRepository implements IRetrieveRepository {
  /**
   * Creates a retrieve repository instance.
   *
   * @param database - MongoDB database instance.
   * @param options - Default MongoDB aggregation options.
   */
  constructor(
    public database: Db,
    public options?: FindOneOptions,
  ) { }

  /**
   * Retrieves a record by its ID.
   *
   * Applies filtering, actor lookup, and output projection stages.
   *
   * @param _id - Activity log ID.
   * @returns The record if found, otherwise null.
   */
  async handle(_id: string): Promise<IRetrieveOutput | null> {
    const pipeline: IPipeline[] = [
      ...this.pipeFilter(_id),
      ...this.pipeProject(),
    ];

    const response = await this.database
      .collection(IDEMPOTENCY_MODULE.COLLECTION)
      .aggregate<IRetrieveOutput>(pipeline, {
        ...this.options,
      })
      .toArray();

    if (response.length === 0) {
      return null;
    }

    return MongoQueryBuilder.fromObjectIds(response[0], IDEMPOTENCY_MODULE.OBJECT_ID_FIELDS);
  }

  /**
   * Creates a pipeline stage to filter an record by its ID.
   *
   * @param _id - Activity log ID.
   * @returns Aggregation pipeline stages for filtering.
   */
  private pipeFilter(_id: string): IPipeline[] {
    return [{
      $match: {
        _id,
      },
    }];
  }

  /**
   * Creates a pipeline stage to format the record output.
   *
   * Selects the required record fields and structures
   * the associated actor information.
   *
   * @returns Aggregation pipeline stages for projecting the output.
   */
  private pipeProject(): IPipeline[] {
    return [
      {
        $project: {
          _id: 1,
          request_hash: 1,
          created_at: 1,
          expires_at: 1,
          response: 1,
        },
      },
    ];
  }
}