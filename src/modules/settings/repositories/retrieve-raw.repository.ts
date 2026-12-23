
import { MongoQueryBuilder } from '@point-hub/papi';
import { type Db, type FindOneOptions, ObjectId } from 'mongodb';

import { SETTINGS_MODULE } from '../constants';
import { type ISetting } from '../entities/entity';

/**
 * Defines the contract for retrieving a single record.
 */
export interface IRetrieveRawRepository {
  /**
   * Retrieves the raw document by its ID without additional aggregation.
   *
   * @param _id - MongoDB document ID.
   * @returns The raw document or null if not found.
   */
  handle(_id: string): Promise<ISetting | null>
}

/**
 * Repository for retrieving a single record from MongoDB.
 *
 * Provides raw document retrieval and formatted retrieval with
 * related creator information.
 */
export class RetrieveRawRepository implements IRetrieveRawRepository {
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
   * Retrieves the raw document by its ID.
   *
   * Converts the provided string ID into a MongoDB ObjectId
   * before querying the collection.
   *
   * @param _id - MongoDB document ID.
   * @returns The raw document or null if not found.
   */
  async handle(_id: string): Promise<ISetting | null> {
    const response = await this.database.collection(SETTINGS_MODULE.COLLECTION)
      .findOne<ISetting>(
        { _id: new ObjectId(_id) },
        this.options,
      );

    return response ? MongoQueryBuilder.fromObjectIds(response, SETTINGS_MODULE.OBJECT_ID_FIELDS) : null;
  }
}
