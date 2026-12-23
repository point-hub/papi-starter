import { type IPipeline, MongoQueryBuilder } from '@point-hub/papi';
import { type Db, type FindOneOptions, ObjectId } from 'mongodb';

import type { IUserReference } from '@/modules/users/entities/entity';

import { EXAMPLES_MODULE } from '../constants';
import type { IExample } from '../entities/entity';

/**
 * Repository contract for retrieving a single record.
 */
export interface IRetrieveRepository {
  /**
   * Retrieves a record by its ID.
   *
   * @param _id - Activity log ID.
   * @returns The record if found, otherwise null.
   */
  handle(_id: string): Promise<IRetrieveOutput | null>
}

/**
 * Represents the output of a retrieved record.
 */
export type IRetrieveOutput = Omit<IExample, 'created_by_id' | 'updated_by_id'> & {
  created_by: IUserReference
  updated_by: IUserReference
} & Required<Pick<IExample, 'code' | 'name' | 'gender' | 'composite_unique_1' | 'composite_unique_2'>>

/**
 * Repository for retrieving a single record.
 *
 * Uses MongoDB aggregation to retrieve the record,
 * join the associated user information, and format the output.
 */
export class RetrieveRepository implements IRetrieveRepository {
  /**
   * Creates a retrieve repository instance.
   *
   * @param database - MongoDB database instance.
   * @param options - Default MongoDB aggregation options.
   */
  constructor(
    public database: Db,
    public options?: FindOneOptions,
  ) { }

  /**
   * Retrieves a record by its ID.
   *
   * Applies filtering, actor lookup, and output projection stages.
   *
   * @param _id - Activity log ID.
   * @returns The record if found, otherwise null.
   */
  async handle(_id: string): Promise<IRetrieveOutput | null> {
    const pipeline: IPipeline[] = [
      ...this.pipeFilter(_id),
      ...this.pipeJoinUser('created_by'),
      ...this.pipeJoinUser('updated_by'),
      ...this.pipeProject(),
    ];

    const response = await this.database
      .collection(EXAMPLES_MODULE.COLLECTION)
      .aggregate<IRetrieveOutput>(pipeline, this.options)
      .toArray();

    if (response.length === 0) {
      return null;
    }

    return MongoQueryBuilder.fromObjectIds(response[0], EXAMPLES_MODULE.OBJECT_ID_FIELDS);
  }

  /**
   * Creates a pipeline stage to filter an record by its ID.
   *
   * Converts string IDs into ObjectId instances before matching.
   *
   * @param _id - Activity log ID.
   * @returns Aggregation pipeline stages for filtering.
   */
  private pipeFilter(_id: string | ObjectId): IPipeline[] {
    return [{
      $match: {
        _id: new ObjectId(_id),
      },
    }];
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
   * Creates a pipeline stage to format the record output.
   *
   * Selects the required record fields and structures
   * the associated actor information.
   *
   * @returns Aggregation pipeline stages for projecting the output.
   */
  private pipeProject(): IPipeline[] {
    return [
      {
        $project: {
          _id: 1,
          code: 1,
          name: 1,
          age: 1,
          gender: 1,
          notes: 1,
          composite_unique_1: 1,
          composite_unique_2: 1,
          optional_unique: 1,
          optional_composite_unique_1: 1,
          optional_composite_unique_2: 1,
          xxx_composite_unique_1: 1,
          xxx_composite_unique_2: 1,
          is_archived: 1,
          created_at: 1,
          created_by: 1,
          updated_at: 1,
          updated_by: 1,
        },
      },
    ];
  }
}