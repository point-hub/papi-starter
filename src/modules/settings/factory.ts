import { faker } from '@faker-js/faker';
import { BaseFactory } from '@point-hub/papi';
import { type Db } from 'mongodb';

import type { ISetting } from './entities/entity';
import { CreateRepository } from './repositories/create.repository';
import { CreateManyRepository } from './repositories/create-many.repository';

/**
 * Factory for generating and creating settings records.
 *
 * Uses Faker to generate sample settings data and repositories
 * to persist records in MongoDB.
 */
export default class SettingFactory extends BaseFactory<ISetting> {
  /**
   * Create a settings factory.
   *
   * @param dbConnection - MongoDB database instance.
   * @param options - Default options passed to the settings repositories.
   */
  constructor(
    public dbConnection: Db,
    public options?: Record<string, unknown>,
  ) {
    super();
  }

  /**
   * Define the default attributes for a settings record.
   *
   * @returns Generated settings data.
   */
  definition(): ISetting {
    const now = new Date();

    return {
      user_id: undefined, // inject
      values: {
        theme: 'dark',
        language: 'en',
        notifications: faker.datatype.boolean(),
      },
      created_at: now,
      created_by_id: undefined, // inject
      updated_at: now,
      updated_by_id: undefined, // inject
    };
  }

  /**
   * Generate and persist a single settings record.
   *
   * @returns The response of the repository operation.
   */
  async create() {
    const createRepository = new CreateRepository(this.dbConnection, this.options);
    return createRepository.handle(this.makeOne());
  }

  /**
   * Generate and persist multiple settings records.
   *
   * @param count - Number of settings records to generate.
   * @returns The response of the repository operation.
   */
  async createMany(count: number) {
    const createManyRepository = new CreateManyRepository(this.dbConnection, this.options);
    return createManyRepository.handle(this.makeMany(count));
  }
}