import { faker } from '@faker-js/faker';
import { BaseFactory } from '@point-hub/papi';
import type { Db } from 'mongodb';

import type { ICreateUser } from './entities/create.entity';
import { CreateRepository } from './repositories/create.repository';
import { CreateManyRepository } from './repositories/create-many.repository';

/**
 * Factory for generating and creating user records.
 *
 * Uses Faker to generate sample user data and repositories
 * to persist records in MongoDB.
 */
export default class UserFactory extends BaseFactory<ICreateUser> {
  /**
   * Create a user factory.
   *
   * @param database - MongoDB database instance.
   * @param options - Default options passed to the user repositories.
   */
  constructor(public database: Db, public options?: Record<string, unknown>) {
    super();
  }

  /**
   * Define the default attributes for a user record.
   *
   * Generates randomized sample data using Faker.
   * The `role_id` field is intentionally left undefined
   * because it must be injected by the caller.
   *
   * @returns Generated user data.
   */
  definition() {
    const username = faker.internet.username();
    const email = faker.internet.email();

    return {
      name: faker.person.fullName(),
      username: username,
      email: email,
      password: faker.internet.password(),
      is_verified: true,
      email_verifications: [
        {
          email,
          requested_at: faker.date.recent(),
          code: faker.string.numeric(6),
          url: faker.internet.url(),
          is_verified: true,
        },
      ],
      role_id: undefined, // inject
      is_archived: false,
      created_at: new Date(),
      created_by_id: undefined, // injected
      updated_at: new Date(),
      updated_by_id: undefined, // injected
    };
  }

  /**
   * Generate and persist a single user record.
   *
   * Uses CreateRepository to insert the generated user data.
   *
   * @returns The response of the repository operation.
   */
  async create() {
    const createRepository = new CreateRepository(this.database, this.options);
    return await createRepository.handle(this.makeOne());
  }

  /**
   * Generate and persist multiple user records.
   *
   * Uses CreateManyRepository to insert the generated user data.
   *
   * @param count - Number of user records to generate.
   * @returns The response of the repository operation.
   */
  async createMany(count: number) {
    const createManyRepository = new CreateManyRepository(this.database, this.options);
    return await createManyRepository.handle(this.makeMany(count));
  }
}