import { type Db, type DeleteOptions, ObjectId } from 'mongodb';

import { PERMISSIONS_MODULE } from '../constants';

/**
 * Defines the contract for deleting multiple documents from a collection.
 */
export interface IDeleteManyRepository {
  /**
   * Deletes multiple documents by their identifiers.
   *
   * @param ids - An array of document identifiers, either strings or MongoDB ObjectIds.
   * @returns The number of documents successfully deleted.
   */
  handle(ids: string[]): Promise<IDeleteManyOutput>
}
/**
 * Represents the response of a bulk delete operation.
 */
export interface IDeleteManyOutput {
  /** The number of documents deleted. */
  deleted_count: number
}
/**
 * Provides functionality for deleting multiple documents from a MongoDB collection.
 */
export class DeleteManyRepository implements IDeleteManyRepository {
  /**
   * Creates a DeleteManyRepository instance.
   *
   * @param database - The MongoDB database instance.
   * @param options - Optional MongoDB delete operation options.
   */
  constructor(
    public database: Db,
    public options?: DeleteOptions,
  ) { }

  /**
   * Deletes multiple documents matching the provided identifiers.
   *
   * String identifiers are converted to MongoDB ObjectIds before executing
   * the delete operation.
   *
   * @param ids - An array of document identifiers, either strings or MongoDB ObjectIds.
   * @returns The number of documents successfully deleted.
   */
  public async handle(ids: string[]): Promise<IDeleteManyOutput> {
    const response = await this.database.collection(PERMISSIONS_MODULE.COLLECTION).deleteMany(
      {
        _id: {
          $in: ids.map((id) => new ObjectId(id)),
        },
      },
      this.options,
    );

    return {
      deleted_count: response.deletedCount,
    };
  }
}