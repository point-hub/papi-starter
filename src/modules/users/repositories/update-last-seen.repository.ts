import { type Db, ObjectId, type UpdateOptions } from 'mongodb';

import { USERS_MODULE } from '../constants';

/**
 * Defines the contract for updating a user's last-seen information.
 */
export interface IUpdateLastSeenRepository {
  /**
   * Updates a user's last-seen information by their document ID.
   *
   * @param _id - ID of the user document to update.
   * @returns The number of matched and modified documents.
   */
  handle(_id: string): Promise<IUpdateLastSeenOutput>;
}

/**
 * Represents the response of a last-seen update.
 */
export interface IUpdateLastSeenOutput {
  /** Number of documents matching the update filter. */
  matched_count: number;

  /** Number of documents modified by the update. */
  modified_count: number;
}

/**
 * MongoDB implementation of the user last-seen update repository.
 *
 * Updates a user document in the users collection using its MongoDB ObjectId.
 */
export class UpdateLastSeenRepository implements IUpdateLastSeenRepository {
  /**
   * Creates a new last-seen update repository instance.
   *
   * @param database - MongoDB database instance.
   * @param options - Default MongoDB update options.
   */
  constructor(
    public database: Db,
    public options?: UpdateOptions,
  ) { }

  /**
   * Updates a user's last-seen information.
   *
   * Converts string IDs into ObjectId instances and applies the provided
   * fields using MongoDB's `$set` operator.
   *
   * Merges the default update options with method-specific options,
   * allowing method-specific options to override the defaults.
   *
   * @param _id - ID of the user document to update.
   * @returns The number of matched and modified documents.
   */
  async handle(_id: string): Promise<IUpdateLastSeenOutput> {
    const objectId = typeof _id === 'string' ? new ObjectId(_id) : _id;

    const response = await this.database.collection(USERS_MODULE.COLLECTION).updateOne(
      { _id: objectId },
      {
        $set: {
          last_seen: new Date(),
        },
      },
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