import { type IDocument, MongoQueryBuilder } from '@point-hub/papi';
import { type Db, type UpdateOptions } from 'mongodb';

import { IDEMPOTENCY_MODULE } from '../constants';
import type { IIdempotency } from '../entities/entity';

/**
 * Defines the contract for updating a single document in a collection.
 */
export interface IUpdateRepository {
  /**
   * Updates a document by its ID.
   *
   * @param _id - The ID of the document to update.
   * @param document - The fields to update.
   * @returns The number of matched and modified documents.
   */
  handle(_id: string, document: IDocument): Promise<IUpdateOutput>;
}

/**
 * Represents the response of a single-document update.
 */
export interface IUpdateOutput {
  /** The number of documents matching the update filter. */
  matched_count: number;

  /** The number of documents modified by the update. */
  modified_count: number;
}

/**
 * Provides MongoDB implementation for updating a single document.
 */
export class UpdateRepository implements IUpdateRepository {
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
  async handle(_id: string, document: IDocument): Promise<IUpdateOutput> {
    const response = await this.database.collection<IIdempotency>(IDEMPOTENCY_MODULE.COLLECTION)
      .updateOne(
        { _id },
        MongoQueryBuilder.buildUpdateData(MongoQueryBuilder.toObjectIds(document, IDEMPOTENCY_MODULE.OBJECT_ID_FIELDS)),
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