
import { type IDocument, MongoQueryBuilder } from '@point-hub/papi';
import { type Db, type UpdateOptions } from 'mongodb';

import { SETTINGS_MODULE } from '../constants';

/**
 * Defines the contract for updating a user's settings.
 */
export interface IUpdateByUserRepository {
  handle(userId: string, document: IDocument): Promise<IUpdateByUserOutput>;
}

/**
 * Represents the response of a single-document update.
 */
export interface IUpdateByUserOutput {
  matched_count: number;
  modified_count: number;
}

/**
 * Provides MongoDB implementation for updating a user's settings.
 */
export class UpdateByUserRepository implements IUpdateByUserRepository {
  constructor(
    public database: Db,
    public options?: UpdateOptions,
  ) { }

  /**
   * Updates settings belonging to a specific user.
   *
   * Uses dot notation to update individual values without replacing
   * the entire values object.
   */
  async handle(userId: string, document: IDocument): Promise<IUpdateByUserOutput> {
    const updateData = MongoQueryBuilder.buildUpdateData(
      MongoQueryBuilder.toObjectIds(
        document,
        SETTINGS_MODULE.OBJECT_ID_FIELDS,
      ),
    );

    const response = await this.database
      .collection(SETTINGS_MODULE.COLLECTION)
      .updateOne(
        {
          user_id: userId,
        },
        updateData,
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
