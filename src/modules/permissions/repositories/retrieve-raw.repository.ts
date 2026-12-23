
import { MongoQueryBuilder } from '@point-hub/papi';
import { type Db, type FindOneOptions, ObjectId } from 'mongodb';

import { PERMISSIONS_MODULE } from '../constants';
import { type IPermission } from '../entities/entity';

/**
 * Defines the contract for retrieving a single record.
 */
export interface IRetrieveRawRepository {
  /**
   * Retrieves the raw document by its ID without additional transformation.
   *
   * @param _id - MongoDB document ID.
   * @returns A promise containing the raw document or null if not found.
   */
  handle(_id: string): Promise<IPermission | null>
}
/**
 * Repository for retrieving a single record from MongoDB.
 *
 * Provides methods for retrieving either the raw document or a projected
 * document containing only the fields required in the response.
 */
export class RetrieveRawRepository implements IRetrieveRawRepository {
  /**
   * Creates a retrieve repository.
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
   * Does not apply field projection or additional transformation.
   *
   * @param _id - MongoDB document ID.
   * @returns A promise containing the raw document or null if not found.
   */
  async handle(_id: string): Promise<IPermission | null> {
    const response = await this.database.collection(PERMISSIONS_MODULE.COLLECTION).
      findOne<IPermission>(
        { _id: new ObjectId(_id) },
        this.options,
      );

    return response ? MongoQueryBuilder.fromObjectIds(response, PERMISSIONS_MODULE.OBJECT_ID_FIELDS) : null;
  }
}
