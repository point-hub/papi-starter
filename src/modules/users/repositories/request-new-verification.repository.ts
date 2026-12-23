
import { type Db, ObjectId, type UpdateFilter, type UpdateOptions } from 'mongodb';

import { USERS_MODULE } from '../constants';
import type { IUpdateUser } from '../entities/update.entity';

export interface IRequestEmailVerificationData {
  requested_at: Date;
  email: string;
  code: string;
  url: string;
}

export interface IRequestEmailVerificationRepository {
  /**
   * Updates an existing email verification entry.
   *
   * @param _id - The user ID.
   * @param email - The email address to match.
   * @param data - The verification data to update.
   */
  handle(
    _id: string,
    data: IRequestEmailVerificationData,
  ): Promise<IUpdateOutput>;
}

export interface IUpdateOutput {
  matched_count: number;
  modified_count: number;
}

export class RequestEmailVerificationRepository implements IRequestEmailVerificationRepository {
  constructor(
    public database: Db,
    public options?: UpdateOptions,
  ) { }

  async handle(
    _id: string,
    data: IRequestEmailVerificationData,
  ): Promise<IUpdateOutput> {
    const filter = {
      _id: new ObjectId(_id),
      email_verifications: {
        $elemMatch: {
          email: data.email,
          is_verified: false,
        },
      },
    };

    const update: UpdateFilter<IUpdateUser> = {
      $set: {
        'email_verifications.$.is_verified': false,
        'email_verifications.$.requested_at': data.requested_at,
        'email_verifications.$.code': data.code,
        'email_verifications.$.url': data.url,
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
