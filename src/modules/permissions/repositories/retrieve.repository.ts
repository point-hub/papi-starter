import { type IPipeline, MongoQueryBuilder } from '@point-hub/papi';
import { type AggregateOptions, type Db, ObjectId } from 'mongodb';

import { PERMISSIONS_MODULE } from '../constants';
import type { IPermission } from '../entities/entity';

/**
 * Defines the contract for retrieving a single record.
 */
export interface IRetrieveRepository {
  /**
   * Retrieves a document by its ID with the fields required in the response.
   *
   * @param _id - MongoDB document ID.
   * @returns A promise containing the formatted document or null if not found.
   */
  handle(_id: string): Promise<IRetrieveOutput | null>
}
/**
 * Represents the output of retrieving a single record.
 */
export type IRetrieveOutput = IPermission

/**
 * Repository for retrieving a single record from MongoDB.
 *
 * Provides methods for retrieving either the raw document or a projected
 * document containing only the fields required in the response.
 *
 * @example
 * ```ts
 * const repository = new RetrieveRepository(database)
 *
 * const record = await repository.handle('64f123456789abcdef123456')
 * ```
 */
export class RetrieveRepository implements IRetrieveRepository {
  /**
   * Creates a retrieve repository.
   *
   * @param database - MongoDB database instance.
   * @param options - Optional MongoDB find or aggregation options.
   */
  constructor(
    public database: Db,
    public options?: AggregateOptions,
  ) { }

  /**
   * Retrieves a document by its ID with the fields required in the response.
   *
   * Builds and executes an aggregation pipeline to filter the document
   * by its ID and project the required response fields.
   *
   * @param _id - MongoDB document ID.
   * @returns A promise containing the formatted document or null if not found.
   */
  async handle(_id: string): Promise<IRetrieveOutput | null> {
    const pipeline: IPipeline[] = [
      ...this.pipeFilter(_id),
      ...this.pipeProject(),
    ];

    const response = await this.database.collection(PERMISSIONS_MODULE.COLLECTION).aggregate<IRetrieveOutput>(pipeline, {
      ...this.options,
    }).toArray();

    if (response.length === 0) {
      return null;
    }

    return MongoQueryBuilder.fromObjectIds(response[0], PERMISSIONS_MODULE.OBJECT_ID_FIELDS);
  }

  /**
   * Builds the aggregation match stage for filtering by document ID.
   *
   * Converts a string ID into a MongoDB ObjectId when necessary.
   *
   * @param _id - MongoDB document ID.
   * @returns Aggregation pipeline stages containing the match filter.
   */
  private pipeFilter(_id: string | ObjectId): IPipeline[] {
    return [{
      $match: {
        _id: new ObjectId(_id),
      },
    }];
  }

  /**
   * Builds the aggregation projection stage.
   *
   * Includes only the fields required in the retrieve response.
   *
   * @returns Aggregation pipeline stages containing the projection.
   *
   * @example
   * ```ts
   * // {
   * //   $project: {
   * //     _id: 1,
   * //     name: 1,
   * //     created_at: 1
   * //   }
   * // }
   * ```
   */
  private pipeProject(): IPipeline[] {
    return [
      {
        $project: {
          _id: 1,
          name: 1,
          created_at: 1,
        },
      },
    ];
  }
}
