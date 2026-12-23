import { type Db, type UpdateOptions } from 'mongodb';

import { COUNTERS_MODULE } from '../constants';

/**
 * Defines the contract for updating a single document in a collection.
 */
export interface IUpdateIncRepository {
  /**
   * Updates a document by its ID.
   *
   * @param name - The name of the counter to increment.
   * @param inc - The increment value (defaults to 1).
   * @param updated_at - The current timestamp.
   * @returns The number of matched and modified documents.
   */
  handle(name: string, inc: number, updated_at: Date): Promise<IUpdateIncOutput>;
}

/**
 * Represents the response of a single-document update.
 */
export interface IUpdateIncOutput {
  /** The number of documents matching the update filter. */
  matched_count: number;

  /** The number of documents modified by the update. */
  modified_count: number;
}

/**
 * Provides MongoDB implementation for updating a single document.
 */
export class UpdateIncRepository implements IUpdateIncRepository {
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
   * Increments the sequence value of a counter matching the provided name.
   *
   * Uses MongoDB's $inc operator to atomically increment the sequence value.
   *
   * @param name - The name of the counter to increment.
   * @param inc - The increment value (defaults to 1).
   * @param updated_at - The current timestamp.
   * @returns The number of matched and modified documents.
   */
  async handle(name: string, inc = 1, updated_at: Date): Promise<IUpdateIncOutput> {
    const response = await this.database.collection(COUNTERS_MODULE.COLLECTION).updateOne({ name }, {
      $inc: { seq: inc },
      $set: { updated_at },
    }, {
      ...this.options,
      ignoreUndefined: true,
    });

    return {
      matched_count: response.matchedCount,
      modified_count: response.modifiedCount,
    };
  }
}