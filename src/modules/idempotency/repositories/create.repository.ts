import { type IDocument, MongoQueryBuilder } from '@point-hub/papi';
import type { Db, InsertOneOptions } from 'mongodb';

import { IDEMPOTENCY_MODULE } from '../constants';


/**
 * Defines the contract for inserting a single document into a collection.
 */
export interface ICreateRepository {
  /**
   * Inserts a document into the collection.
   *
   * @param document - The document to insert.
   * @returns The inserted document ID.
   */
  handle(document: IDocument): Promise<ICreateOutput>;
}

/**
 * Represents the response of a single-document insertion.
 */
export interface ICreateOutput {
  /** The ID of the inserted document as a string. */
  inserted_id: string;
}

/**
 * Provides MongoDB implementation for inserting a single document.
 *
 * Converts the MongoDB ObjectId into a string before returning the response
 * to prevent database-specific types from leaking into the repository output.
 */
export class CreateRepository implements ICreateRepository {
  /**
   * Creates a repository instance.
   *
   * @param database - The MongoDB database instance.
   * @param options - Optional MongoDB insertion options.
   */
  constructor(
    public database: Db,
    public options?: InsertOneOptions,
  ) { }

  /**
   * Inserts a document into the configured collection.
   *
   * @param document - The document to insert.
   * @returns The inserted document ID.
   */
  async handle(document: IDocument): Promise<ICreateOutput> {
    const response = await this.database.collection(IDEMPOTENCY_MODULE.COLLECTION).insertOne(
      MongoQueryBuilder.toObjectIds(document, IDEMPOTENCY_MODULE.OBJECT_ID_FIELDS),
      {
        ...this.options,
        ignoreUndefined: true,
      });

    return {
      inserted_id: response.insertedId.toString(),
    };
  }
}