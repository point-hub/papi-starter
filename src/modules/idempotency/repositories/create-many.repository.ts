import { MongoQueryBuilder } from '@point-hub/papi';
import type { BulkWriteOptions, Db, Document } from 'mongodb';

import { IDEMPOTENCY_MODULE } from '../constants';

/**
 * Defines the contract for creating multiple documents in a collection.
 */
export interface ICreateManyRepository {
  /**
   * Creates multiple documents.
   *
   * @param documents - The documents to insert.
   * @returns The identifiers and total count of inserted documents.
   */
  handle(documents: Document[]): Promise<ICreateManyOutput>
}

/**
 * Represents the response of a bulk document creation operation.
 */
export interface ICreateManyOutput {
  /** The identifiers of the inserted documents. */
  inserted_ids: string[]

  /** The total number of documents inserted. */
  inserted_count: number
}

/**
 * Provides functionality for creating multiple documents in a MongoDB collection.
 */
export class CreateManyRepository implements ICreateManyRepository {
  /**
   * Creates a CreateManyRepository instance.
   *
   * @param database - The MongoDB database instance.
   * @param options - Optional MongoDB bulk write operation options.
   */
  constructor(
    public database: Db,
    public options?: BulkWriteOptions,
  ) { }

  /**
   * Inserts multiple documents into the collection.
   *
   * @param documents - The documents to insert.
   * @returns The identifiers and total count of inserted documents.
   */
  public async handle(documents: Document[]): Promise<ICreateManyOutput> {
    const response = await this.database.collection(IDEMPOTENCY_MODULE.COLLECTION).insertMany(
      documents.map(document => MongoQueryBuilder.toObjectIds(document, IDEMPOTENCY_MODULE.OBJECT_ID_FIELDS)),
      {
        ...this.options,
        ignoreUndefined: true,
      });

    return {
      inserted_ids: Object.values(response.insertedIds).map(id => id.toString()),
      inserted_count: response.insertedCount,
    };
  }
}