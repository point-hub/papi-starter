import { type IDocument, MongoQueryBuilder } from '@point-hub/papi';
import type { Db, InsertOneOptions } from 'mongodb';

import { USERS_MODULE } from '../constants';

/**
 * Defines the contract for registering a new user.
 */
export interface ISignupRepository {
  /**
   * Inserts a new user document into the collection.
   *
   * @param document - User document to insert.
   * @returns The inserted user document ID.
   */
  handle(document: IDocument): Promise<ISignupOutput>;
}

/**
 * Represents the response of a successful user registration.
 */
export interface ISignupOutput {
  /** ID of the inserted user document as a string. */
  inserted_id: string;
}

/**
 * MongoDB implementation of the user signup repository.
 *
 * Inserts a new user document into the users collection and converts
 * the MongoDB ObjectId into a string before returning the response.
 */
export class SignupRepository implements ISignupRepository {
  /**
   * Creates a new signup repository instance.
   *
   * @param database - MongoDB database instance.
   * @param options - Default MongoDB insertion options.
   */
  constructor(
    public database: Db,
    public options?: InsertOneOptions,
  ) { }

  /**
   * Registers a new user by inserting their document into the collection.
   *
   * Merges the default insertion options with method-specific options,
   * allowing method-specific options to override the defaults.
   *
   * @param document - User document to insert.
   * @returns The inserted user document ID as a string.
   */
  async handle(document: IDocument): Promise<ISignupOutput> {
    const response = await this.database.collection(USERS_MODULE.COLLECTION).insertOne(MongoQueryBuilder.toObjectIds(document, USERS_MODULE.OBJECT_ID_FIELDS), {
      ...this.options,
      ignoreUndefined: true,
    });

    return {
      inserted_id: response.insertedId.toString(),
    };
  }
}