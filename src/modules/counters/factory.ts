import { faker } from '@faker-js/faker';
import { BaseFactory } from '@point-hub/papi';
import type { Db } from 'mongodb';

import { type ICounter } from './entities/entity';
import { CreateRepository } from './repositories/create.repository';
import { CreateManyRepository } from './repositories/create-many.repository';

/**
 * Factory for generating and creating counter records.
 *
 * Uses Faker to generate sample counter data and repositories
 * to persist records in MongoDB.
 */
export default class CounterFactory extends BaseFactory<ICounter> {
  /**
   * Create a counter factory.
   *
   * @param dbConnection - MongoDB database instance.
   * @param options - Default options passed to the counter repositories.
   */
  constructor(public dbConnection: Db, public options?: Record<string, unknown>) {
    super();
  }

  /**
   * Define the default attributes for a counter record.
   *
   * Generates randomized sample data using Faker.
   *
   * @returns Generated counter data.
   */
  definition() {
    return {
      name: faker.person.fullName(),
      template: faker.word.sample(),
      seq: 0,
      seq_pad: 4,
      created_at: new Date(),
      updated_at: new Date(),
    } as ICounter;
  }

  /**
   * Generate and persist a single counter record.
   *
   * Uses CreateRepository to insert the generated counter data.
   *
   * @returns The response of the repository operation.
   */
  async create() {
    const createRepository = new CreateRepository(this.dbConnection, this.options);
    return await createRepository.handle(this.makeOne());
  }

  /**
   * Generate and persist multiple counter records.
   *
   * Uses CreateManyRepository to insert the generated counter data.
   *
   * @param count - Number of counter records to generate.
   * @returns The response of the repository operation.
   */
  async createMany(count: number) {
    const createManyRepository = new CreateManyRepository(this.dbConnection, this.options);
    return await createManyRepository.handle(this.makeMany(count));
  }
}