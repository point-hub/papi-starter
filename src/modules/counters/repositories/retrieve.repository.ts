import { type IPipeline, MongoQueryBuilder } from '@point-hub/papi';
import { type Db, type FindOneOptions, ObjectId } from 'mongodb';

import { COUNTERS_MODULE } from '../constants';
import type { ICounter } from '../entities/entity';

/**
 * Defines the contract for retrieving a single record.
 */
export interface IRetrieveRepository {
  /**
   * Retrieves a document with its related creator information.
   *
   * @param _id - MongoDB document ID.
   * @returns The formatted document or null if not found.
   */
  handle(_id: string): Promise<IRetrieveOutput | null>
}

/**
 * Represents the formatted output of a retrieved record.
 */
export type IRetrieveOutput = Required<Pick<ICounter,
  | '_id'
  | 'name'
  | 'template'
  | 'seq'
  | 'seq_pad'
  | 'created_at'
  | 'updated_at'
>>

/**
 * Repository for retrieving a single record from MongoDB.
 *
 * Provides raw document retrieval and formatted retrieval with
 * related creator information.
 */
export class RetrieveRepository implements IRetrieveRepository {
  /**
   * Creates a new retrieve repository instance.
   *
   * @param database - MongoDB database instance.
   * @param options - Optional MongoDB find or aggregation options.
   */
  constructor(
    public database: Db,
    public options?: FindOneOptions,
  ) { }

  /**
   * Retrieves a formatted document by its ID.
   *
   * Applies the following aggregation stages:
   * - Filters the document by ID.
   * - Joins creator information from the users collection.
   * - Projects the fields required by the response.
   *
   * @param _id - MongoDB document ID.
   * @returns The formatted document or null if not found.
   */
  async handle(_id: string): Promise<IRetrieveOutput | null> {
    const pipeline: IPipeline[] = [
      ...this.pipeFilter(_id),
      ...this.pipeProject(),
    ];

    const response = await this.database.collection(COUNTERS_MODULE.COLLECTION).aggregate<IRetrieveOutput>(pipeline, this.options).toArray();

    if (response.length === 0) {
      return null;
    }

    return MongoQueryBuilder.fromObjectIds(response[0], COUNTERS_MODULE.OBJECT_ID_FIELDS);
  }

  /**
   * Builds an aggregation match stage to filter a document by ID.
   *
   * Converts the provided string ID into a MongoDB ObjectId
   * when necessary.
   *
   * @param _id - MongoDB document ID.
   * @returns MongoDB aggregation match stage.
   */
  private pipeFilter(_id: string): IPipeline[] {
    return [{
      $match: {
        _id: new ObjectId(_id),
      },
    }];
  }

  /**
   * Builds the aggregation projection stage.
   *
   * Includes only the fields required by the retrieve response,
   * excluding all other fields from the response document.
   *
   * @returns MongoDB projection stage.
   */
  private pipeProject(): IPipeline[] {
    return [
      {
        $project: {
          _id: 1,
          name: 1,
          template: 1,
          seq: 1,
          seq_pad: 1,
          created_at: 1,
          updated_at: 1,
        },
      },
    ];
  }
}
