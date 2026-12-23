import { type IPipeline, MongoQueryBuilder } from '@point-hub/papi';
import { type Db, type FindOneOptions, ObjectId } from 'mongodb';

import type { IRole } from '@/modules/roles/entities/entity';

import { USERS_MODULE } from '../constants';
import { type IUser, type IUserReference } from '../entities/entity';

/**
 * Defines the contract for retrieving a single record.
 */
export interface IRetrieveRepository {
  /**
   * Retrieves a document with its related creator information.
   *
   * @param _id - MongoDB document ID.
   * @returns The formatted document or null if not found.
   */
  handle(_id: string): Promise<IRetrieveOutput | null>
}

/**
 * Represents the formatted output of a retrieved record.
 */
export type IRetrieveOutput = Omit<IUser, 'created_by_id' | 'updated_by_id'> & {
  role?: IRole
  created_by?: IUserReference
  updated_by?: IUserReference
}

/**
 * Repository for retrieving a single record.
 *
 * Provides raw document retrieval and formatted retrieval with
 * related creator information.
 */
export class RetrieveRepository implements IRetrieveRepository {
  /**
   * Creates a new retrieve repository instance.
   *
   * @param database - MongoDB database instance.
   * @param options - Optional MongoDB find or aggregation options.
   */
  constructor(
    public database: Db,
    public options?: FindOneOptions,
  ) { }

  /**
   * Retrieves a formatted document by its ID.
   *
   * Applies the following aggregation stages:
   * - Filters the document by ID.
   * - Joins creator information from the users collection.
   * - Projects the fields required by the response.
   *
   * @param _id - MongoDB document ID.
   * @returns The formatted document or null if not found.
   */
  async handle(_id: string): Promise<IRetrieveOutput | null> {
    const pipeline: IPipeline[] = [
      ...this.pipeFilter(_id),
      ...this.pipeJoinRole(),
      ...this.pipeJoinUser('created_by'),
      ...this.pipeProject(),
    ];

    const response = await this.database.collection(USERS_MODULE.COLLECTION).aggregate<IRetrieveOutput>(pipeline, this.options).toArray();

    if (response.length === 0) {
      return null;
    }

    return MongoQueryBuilder.fromObjectIds(response[0], USERS_MODULE.OBJECT_ID_FIELDS);
  }

  /**
   * Builds an aggregation match stage to filter a document by ID.
   *
   * Converts the provided string ID into a MongoDB ObjectId
   * when necessary.
   *
   * @param _id - MongoDB document ID.
   * @returns MongoDB aggregation match stage.
   */
  private pipeFilter(_id: string | ObjectId): IPipeline[] {
    return [{
      $match: {
        _id: new ObjectId(_id),
      },
    }];
  }

  private pipeJoinRole(): IPipeline[] {
    return [
      {
        $lookup: {
          from: 'roles',
          let: { roleId: '$role_id' },
          pipeline: [
            { $match: { $expr: { $eq: ['$_id', '$$roleId'] } } },
            {
              $project: {
                _id: 1,
                code: 1,
                name: 1,
                permissions: 1,
              },
            },
          ],
          as: 'role',
        },
      },
      {
        $unwind: {
          path: '$role',
          preserveNullAndEmptyArrays: true,
        },
      },
    ];
  }

  /**
   * Builds aggregation stages to join user information from the users collection.
   *
   * Uses the specified field to find the corresponding user and includes their
   * ID, name, username, and email in the response field.
   *
   * Preserves the document when no matching user is found.
   *
   * @param field - User reference field name (e.g. `created_by`, `updated_by`).
   * @returns MongoDB lookup and unwind stages.
   */
  private pipeJoinUser(field: 'created_by' | 'updated_by'): IPipeline[] {
    return [
      {
        $lookup: {
          from: 'users',
          let: { userId: `$${field}_id` },
          pipeline: [
            { $match: { $expr: { $eq: ['$_id', '$$userId'] } } },
            {
              $project: {
                _id: 1,
                name: 1,
                username: 1,
                email: 1,
              },
            },
          ],
          as: field,
        },
      },
      {
        $unwind: {
          path: `$${field}`,
          preserveNullAndEmptyArrays: true,
        },
      },
    ];
  }

  /**
   * Builds the aggregation projection stage.
   *
   * Includes only the fields required by the retrieve response,
   * excluding all other fields from the response document.
   *
   * @returns MongoDB projection stage.
   */
  private pipeProject(): IPipeline[] {
    return [
      {
        $project: {
          _id: 1,
          name: 1,
          username: 1,
          email: 1,
          role: 1,
          notes: 1,
          password: 1,
          is_archived: 1,
          created_at: 1,
          created_by: 1,
        },
      },
    ];
  }
}
