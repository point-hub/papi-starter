import { type IDocument } from '@point-hub/papi';
import { type Db, ObjectId, type UpdateOptions } from 'mongodb';

import { USERS_MODULE } from '../constants';
import type { IUpdateUser, IUpdateUserEmailVerification } from '../entities/update.entity';

export interface IUpdateEmailRepository {
  /**
   * Updates a user's email and appends its verification history.
   *
   * @param _id - The ID of the user to update.
   * @param email - The new email address.
   * @param verification - The email verification record.
   * @returns The number of matched and modified documents.
   */
  handle(
    _id: string,
    verification: IDocument,
  ): Promise<IUpdateEmailOutput>
}

export interface IUpdateEmailOutput {
  /** The number of documents matching the update filter. */
  matched_count: number
  /** The number of documents modified by the update. */
  modified_count: number
}

/**
 * Provides MongoDB implementation for updating a user's email.
 */
export class UpdateEmailRepository implements IUpdateEmailRepository {
  constructor(
    public database: Db,
    public options?: UpdateOptions,
  ) { }

  async handle(
    _id: string,
    verification: IUpdateUserEmailVerification,
  ): Promise<IUpdateEmailOutput> {
    const response = await this.database.collection<IUpdateUser>(USERS_MODULE.COLLECTION).updateOne(
      { _id: new ObjectId(_id) },
      {
        $push: {
          email_verifications: verification,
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