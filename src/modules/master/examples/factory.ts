import { faker } from '@faker-js/faker';
import { BaseFactory } from '@point-hub/papi';
import type { Db } from 'mongodb';

import { type IExample } from './entities/entity';
import { CreateRepository } from './repositories/create.repository';
import { CreateManyRepository } from './repositories/create-many.repository';

/**
 * Factory for generating example records.
 *
 * Provides methods to generate and persist single or multiple
 * example records using Faker.
 */
export default class ExampleFactory extends BaseFactory<IExample> {
  /**
   * Creates a new example factory instance.
   *
   * @param database - MongoDB database instance.
   * @param options - Optional repository configuration.
   */
  constructor(public database: Db, public options?: Record<string, unknown>) {
    super();
  }

  /**
   * Generates a fake example record.
   *
   * @returns A generated example record.
   */
  definition() {
    const now = new Date();

    return {
      code: 'EXAMPLE/' + faker.number.int({ min: 1, max: 99999 }).toString().padStart(5, '0'),
      name: faker.person.fullName(),
      age: faker.number.int({ min: 25, max: 99 }),
      gender: faker.person.gender(),
      composite_unique_1: faker.person.fullName(),
      composite_unique_2: faker.person.fullName(),
      notes: faker.lorem.words(),
      optional_unique: faker.person.fullName(),
      optional_composite_unique_1: faker.person.fullName(),
      optional_composite_unique_2: faker.person.fullName(),
      xxx_composite_unique_1: faker.person.fullName(),
      xxx_composite_unique_2: faker.person.fullName(),
      is_archived: false,
      created_at: now,
      created_by_id: undefined, // injected
      updated_at: now,
      updated_by_id: undefined, // injected
    } as IExample;
  }

  /**
   * Generates and persists a single example record.
   *
   * @returns The created example record.
   */
  async create() {
    const createRepository = new CreateRepository(this.database, this.options);
    return await createRepository.handle(this.makeOne());
  }

  /**
   * Generates and persists multiple example records.
   *
   * @param count - Number of records to generate.
   * @returns The created example records.
   */
  async createMany(count: number) {
    const createManyRepository = new CreateManyRepository(this.database, this.options);
    return await createManyRepository.handle(this.makeMany(count));
  }
}