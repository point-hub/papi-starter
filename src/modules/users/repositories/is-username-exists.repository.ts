import { MongoService } from '@point-hub/papi';
import type { AggregateOptions, Db } from 'mongodb';

import { USERS_MODULE } from '../constants';

/**
 * Defines the contract for checking whether a username already exists.
 */
export interface IIsUsernameExistsRepository {
  /**
   * Checks whether a username exists in the database.
   *
   * @param username - Username to check.
   * @returns `true` if the username exists, otherwise `false`.
   */
  handle(username: string): Promise<boolean>
}

/**
 * MongoDB implementation of the username existence repository.
 */
export class IsUsernameExistsRepository implements IIsUsernameExistsRepository {
  /**
   * Creates a new username existence repository instance.
   *
   * @param database - MongoDB database instance.
   * @param options - Default MongoDB aggregation options.
   */
  constructor(
    public database: Db,
    public options?: AggregateOptions,
  ) { }

  /**
   * Checks whether a username exists in the collection.
   *
   * Retrieves at most one matching document and checks the total
   * document count returned by the pagination response.
   *
   * Merges the default aggregation options with method-specific options,
   * allowing method-specific options to override the defaults.
   *
   * @param username - Username to check.
   * @returns `true` if at least one matching document exists, otherwise `false`.
   */
  async handle(username: string): Promise<boolean> {
    const mongoService = new MongoService(this.database);
    const response = await mongoService.retrievePaginated(
      USERS_MODULE.COLLECTION,
      [{ filter: { username } }],
      {
        page: 1,
        pageSize: 1,
        aggregateOptions: {
          ...this.options,
        },
      });

    return response.pagination.total_document > 0;
  }
}