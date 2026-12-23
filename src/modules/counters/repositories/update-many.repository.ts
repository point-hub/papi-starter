import { type IDocument, MongoQueryBuilder } from '@point-hub/papi';
import type { Db, UpdateOptions } from 'mongodb';

import { COUNTERS_MODULE } from '../constants';

/**
 * Defines the contract for updating multiple documents in a collection.
 */
export interface IUpdateManyRepository {
  /**
   * Updates all documents matching the provided filter.
   *
   * @param filter - The MongoDB query filter used to identify documents.
   * @param document - The fields and update operations to apply.
   * @returns The number of matched and modified documents.
   *
   * @remarks
   * The filter must be constructed and validated by a trusted application
   * layer. Do not pass raw, unvalidated user input directly as a MongoDB filter.
   *
   * An empty filter matches every document in the collection and may response
   * in an unintended bulk update.
   */
  handle(filter: IDocument, document: IDocument): Promise<IUpdateManyOutput>;
}

/**
 * Represents the response of a multiple-document update.
 */
export interface IUpdateManyOutput {
  /** The number of documents matching the update filter. */
  matched_count: number;

  /** The number of documents modified by the update. */
  modified_count: number;
}

/**
 * Provides MongoDB implementation for updating multiple documents.
 *
 * Converts the update data into MongoDB update operators using
 * buildUpdateData before executing the update operation.
 */
export class UpdateManyRepository implements IUpdateManyRepository {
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
   * Updates all documents matching the provided filter.
   *
   * @param filter - The MongoDB query filter used to identify documents.
   * @param document - The fields and update operations to apply.
   * @returns The number of matched and modified documents.
   */
  async handle(filter: IDocument, document: IDocument): Promise<IUpdateManyOutput> {
    const response = await this.database.collection(COUNTERS_MODULE.COLLECTION).updateMany(
      MongoQueryBuilder.toObjectIds(filter, COUNTERS_MODULE.OBJECT_ID_FIELDS),
      MongoQueryBuilder.buildUpdateData(MongoQueryBuilder.toObjectIds(document, COUNTERS_MODULE.OBJECT_ID_FIELDS)),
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