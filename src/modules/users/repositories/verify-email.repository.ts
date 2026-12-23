import type { IDocument } from '@point-hub/papi';
import { type Db, type UpdateFilter, type UpdateOptions } from 'mongodb';

import { USERS_MODULE } from '../constants';
import type { IUpdateUser } from '../entities/update.entity';

export interface IVerifyEmailRepository {
  /**
   * Updates a user's email verification status.
   *
   * @param code - Email verification code.
   * @returns The number of matched and modified datas.
   */
  handle(code: string, data: IDocument): Promise<IVerifyEmailOutput>;
}

export interface IVerifyEmailOutput {
  matched_count: number;
  modified_count: number;
}

interface IData {
  is_verified: boolean
  verified_at: Date
}

/**
 * Provides MongoDB implementation for verifying a user's email.
 */
export class VerifyEmailRepository implements IVerifyEmailRepository {
  constructor(
    public database: Db,
    public options?: UpdateOptions,
  ) { }

  async handle(code: string, data: IData): Promise<IVerifyEmailOutput> {
    const filter = {
      email_verifications: {
        $elemMatch: {
          code,
          is_verified: false,
        },
      },
    };

    const update: UpdateFilter<IUpdateUser> = {
      $set: {
        is_verified: data.is_verified,
        'email_verifications.$.is_verified': data.is_verified,
        'email_verifications.$.verified_at': data.verified_at,
      },
    };

    const response = await this.database
      .collection<IUpdateUser>(USERS_MODULE.COLLECTION)
      .updateOne(filter, update, this.options);

    return {
      matched_count: response.matchedCount,
      modified_count: response.modifiedCount,
    };
  }
}