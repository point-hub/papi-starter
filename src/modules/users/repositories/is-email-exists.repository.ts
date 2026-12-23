import { MongoService } from '@point-hub/papi';
import type { AggregateOptions, Db } from 'mongodb';

import { USERS_MODULE } from '../constants';

/**
 * Repository contract for checking whether an email address already exists.
 */
export interface IIsEmailExistsRepository {
  /**
   * Check whether an email address exists in the database.
   *
   * @param email - Email address to check.
   * @returns `true` if the email address exists, otherwise `false`.
   */
  handle(email: string): Promise<boolean>
}

/**
 * MongoDB implementation of the email existence repository.
 */
export class IsEmailExistsRepository implements IIsEmailExistsRepository {
  /**
   * Create an email existence repository.
   *
   * @param database - MongoDB database instance.
   * @param options - Default MongoDB aggregation options.
   */
  constructor(
    public database: Db,
    public options?: AggregateOptions,
  ) { }

  /**
   * Check whether an email address exists in the collection.
   *
   * Retrieves at most one matching document and checks the total
   * document count returned by the pagination response.
   *
   * @param email - Email address to check.
   * @returns `true` if at least one matching document exists, otherwise `false`.
   */
  async handle(email: string): Promise<boolean> {
    const mongoService = new MongoService(this.database);
    const response = await mongoService.retrievePaginated(
      USERS_MODULE.COLLECTION,
      [{ filter: { email } }],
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