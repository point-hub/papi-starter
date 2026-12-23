import { type IDocument, MongoQueryBuilder } from '@point-hub/papi';
import { type Db, ObjectId, type UpdateOptions } from 'mongodb';

import { USERS_MODULE } from '../constants';

/**
 * Defines the contract for updating a single document in a collection.
 */
export interface IResetPasswordRepository {
  /**
   * Updates a document by its ID.
   *
   * @param _id - The ID of the document to update.
   * @param document - The fields to update.
   * @returns The number of matched and modified documents.
   */
  handle(_id: string, document: IDocument): Promise<IResetPasswordOutput>;
}

/**
 * Represents the response of a single-document update.
 */
export interface IResetPasswordOutput {
  /** The number of documents matching the update filter. */
  matched_count: number;

  /** The number of documents modified by the update. */
  modified_count: number;
}

/**
 * Provides MongoDB implementation for updating a single document.
 */
export class ResetPasswordRepository implements IResetPasswordRepository {
  /**
   * Creates a repository instance.
   *
   * @param database - The MongoDB database instance.
   * @param options - Optional MongoDB update options.
   */
  constructor(
    public database: Db,
    public options?: UpdateOptions,
  ) { }

  /**
   * Updates a document matching the provided ID.
   *
   * Converts string IDs into ObjectId instances and applies the provided
   * document fields using MongoDB's $set operator.
   *
   * @param _id - The ID of the document to update.
   * @param document - The fields to update.
   * @returns The number of matched and modified documents.
   */
  async handle(_id: string, document: IDocument): Promise<IResetPasswordOutput> {
    const objectId = typeof _id === 'string' ? new ObjectId(_id) : _id;

    const response = await this.database.collection(USERS_MODULE.COLLECTION).updateOne(
      { _id: objectId },
      MongoQueryBuilder.buildUpdateData(MongoQueryBuilder.toObjectIds(document, USERS_MODULE.OBJECT_ID_FIELDS)),
      {
        ...this.options,
        ignoreUndefined: true,
      },
    );

    return {
      matched_count: response.matchedCount,
      modified_count: response.modifiedCount,
    };
  }
}