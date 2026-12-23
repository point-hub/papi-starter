import { faker } from '@faker-js/faker';
import { BaseFactory } from '@point-hub/papi';
import type { Db } from 'mongodb';

import { type IRole } from './entities/entity';
import { CreateRepository } from './repositories/create.repository';
import { CreateManyRepository } from './repositories/create-many.repository';

/**
 * Factory for generating and creating role records.
 *
 * Uses Faker to generate sample role data and repositories
 * to persist records in MongoDB.
 */
export default class RoleFactory extends BaseFactory<IRole> {
  /**
   * Create a role factory.
   *
   * @param database - MongoDB database instance.
   * @param options - Default options passed to the role repositories.
   */
  constructor(public database: Db, public options?: Record<string, unknown>) {
    super();
  }

  /**
   * Define the default attributes for a role record.
   *
   * Generates randomized sample data using Faker.
   * The `permissions` and `created_by_id` fields are intentionally left
   * undefined because they must be injected by the caller.
   *
   * @returns Generated role data.
   */
  definition() {
    return {
      name: faker.person.fullName(),
      notes: faker.lorem.words(),
      permissions: undefined, // injected
      is_archived: false,
      created_at: new Date(),
      created_by_id: undefined, // injected
      updated_at: new Date(),
      updated_by_id: undefined, // injected
    } as IRole;
  }

  /**
   * Generate and persist a single role record.
   *
   * Uses CreateRepository to insert the generated role data.
   *
   * @returns The response of the repository operation.
   */
  async create() {
    const createRepository = new CreateRepository(this.database, this.options);
    return await createRepository.handle(this.makeOne());
  }

  /**
   * Generate and persist multiple role records.
   *
   * Uses CreateManyRepository to insert the generated role data.
   *
   * @param count - Number of role records to generate.
   * @returns The response of the repository operation.
   */
  async createMany(count: number) {
    const createManyRepository = new CreateManyRepository(this.database, this.options);
    return await createManyRepository.handle(this.makeMany(count));
  }
}