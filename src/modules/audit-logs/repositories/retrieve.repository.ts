import { type IPipeline, MongoQueryBuilder } from '@point-hub/papi';
import { type Db, type FindOneOptions, ObjectId } from 'mongodb';

import type { IUserReference } from '@/modules/users/entities/entity';

import { AUDIT_LOGS_MODULE } from '../constants';
import type { IAuditLog } from '../entities/entity';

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
 * Represents the formatted output of a retrieved record.
 */
export type IRetrieveOutput = IAuditLog & {
  actor: IUserReference
}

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
      ...this.pipeJoinActorId(),
      ...this.pipeProject(),
    ];

    const response = await this.database
      .collection(AUDIT_LOGS_MODULE.COLLECTION)
      .aggregate<IRetrieveOutput>(pipeline, {
        ...this.options,
      })
      .toArray();

    if (response.length === 0) {
      return null;
    }

    return MongoQueryBuilder.fromObjectIds(response[0], AUDIT_LOGS_MODULE.OBJECT_ID_FIELDS);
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
   * Creates pipeline stages to retrieve the associated actor.
   *
   * Joins the users collection when the actor type is "user".
   * Preserves the record when no matching user is found.
   *
   * @returns Aggregation pipeline stages for joining actor information.
   */
  private pipeJoinActorId(): IPipeline[] {
    return [
      {
        $lookup: {
          from: 'users',
          let: {
            actorId: '$actor_id',
            actorType: '$actor_type',
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$$actorType', 'user'] },
                    { $eq: ['$_id', '$$actorId'] },
                  ],
                },
              },
            },
            {
              $project: {
                _id: 1,
                name: 1,
                username: 1,
                email: 1,
              },
            },
          ],
          as: 'actor',
        },
      },
      {
        $unwind: {
          path: '$actor',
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
          operation_id: 1,
          entity_type: 1,
          entity_id: 1,
          entity_ref: 1,
          actor_type: 1,
          actor_id: 1,
          actor_name: 1,
          actor: {
            _id: '$actor._id',
            name: '$actor.name',
            username: '$actor.username',
            email: '$actor.email',
          },
          action: 1,
          module: 1,
          system_reason: 1,
          user_reason: 1,
          changes: 1,
          metadata: 1,
          created_at: 1,
        },
      },
    ];
  }
}