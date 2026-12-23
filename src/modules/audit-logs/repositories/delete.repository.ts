import { type Db, type DeleteOptions, ObjectId } from 'mongodb';

import { AUDIT_LOGS_MODULE } from '../constants';


/**
 * Defines the contract for deleting a single document from a collection.
 */
export interface IDeleteRepository {
  /**
   * Deletes a document by its ID.
   *
   * @param _id - The ID of the document to delete.
   * @returns The number of deleted documents.
   */
  handle(_id: string): Promise<IDeleteOutput>;
}

/**
 * Represents the response of a single-document deletion.
 */
export interface IDeleteOutput {
  /** The number of documents successfully deleted. */
  deleted_count: number;
}

/**
 * Provides MongoDB implementation for deleting a single document.
 */
export class DeleteRepository implements IDeleteRepository {
  /**
   * Creates a repository instance.
   *
   * @param database - The MongoDB database instance.
   * @param options - Optional MongoDB deletion options.
   */
  constructor(
    public database: Db,
    public options?: DeleteOptions,
  ) { }

  /**
   * Deletes a document matching the provided ID.
   *
   * Converts string IDs into ObjectId instances before querying MongoDB.
   *
   * @param _id - The ID of the document to delete.
   * @returns The number of documents successfully deleted.
   */
  async handle(_id: string): Promise<IDeleteOutput> {
    const response = await this.database.collection(AUDIT_LOGS_MODULE.COLLECTION).deleteOne(
      { _id: new ObjectId(_id) },
      this.options,
    );

    return {
      deleted_count: response.deletedCount,
    };
  }
}