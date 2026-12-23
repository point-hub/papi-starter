import {
  type IPipeline,
  type IQuery,
  MongoService,
} from '@point-hub/papi';
import type { AggregateOptions, Db } from 'mongodb';

import { SETTINGS_MODULE } from '../constants';
import type { ISetting } from '../entities/entity';

/**
 * Defines the contract for retrieving a user's settings values.
 */
export interface IRetrieveByUserRepository {
  handle(query?: IQuery): Promise<ISetting['values'] | null>;
}

/**
 * Repository for retrieving a user's settings values.
 */
export class RetrieveByUserRepository implements IRetrieveByUserRepository {
  constructor(
    public database: Db,
    public options?: AggregateOptions,
  ) { }

  async handle(query?: IQuery): Promise<ISetting['values'] | null> {
    const mongoService = new MongoService(this.database);

    const pipeline: IPipeline[] = [
      {
        $match: {
          user_id: query?.filter?.['user_id'],
        },
      },
      {
        $project: {
          _id: 0,
          values: 1,
        },
      },
      {
        $limit: 1,
      },
    ];

    const response = await mongoService.retrievePaginated(
      SETTINGS_MODULE.COLLECTION,
      pipeline,
      {
        aggregateOptions: {
          ...this.options,
        },
      },
    );

    return response.data[0]?.['values'][query?.filter?.['key']] ?? null;
  }
}