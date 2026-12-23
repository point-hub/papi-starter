import { faker } from '@faker-js/faker';
import { BaseFactory } from '@point-hub/papi';
import type { Db } from 'mongodb';

import { type IAuditLog } from './entities/entity';
import { CreateRepository } from './repositories/create.repository';
import { CreateManyRepository } from './repositories/create-many.repository';

/**
 * Factory for generating and persisting audit log test data.
 *
 * Provides methods to generate individual or multiple audit log records
 * using Faker and persist them through the corresponding repositories.
 */
export default class AuditLogFactory extends BaseFactory<IAuditLog> {
  /**
   * Creates an audit log factory.
   *
   * @param database - MongoDB database instance.
   * @param options - Default options passed to repository operations.
   */
  constructor(public database: Db, public options?: Record<string, unknown>) {
    super();
  }

  /**
   * Generates a fake audit log record.
   *
   * Randomly selects changed fields and generates their before and after
   * values to simulate an audit log entry.
   *
   * Some fields are intentionally left undefined because they are injected
   * by the application or test setup.
   *
   * @returns Generated audit log data.
   */
  definition() {
    const changeableFields = ['name', 'email', 'status', 'role', 'age'];
    const changedFields = faker.helpers.arrayElements(
      changeableFields,
      faker.number.int({ min: 1, max: 3 }),
    );
    const before: Record<string, unknown> = {};
    const after: Record<string, unknown> = {};

    for (const field of changedFields) {
      switch (field) {
        case 'name':
          before[field] = faker.person.fullName();
          after[field] = faker.person.fullName();
          break;
        case 'email':
          before[field] = faker.internet.email();
          after[field] = faker.internet.email();
          break;
        case 'status':
          before[field] = faker.helpers.arrayElement(['inactive', 'pending']);
          after[field] = faker.helpers.arrayElement(['active']);
          break;
        case 'role':
          before[field] = faker.helpers.arrayElement(['user']);
          after[field] = faker.helpers.arrayElement(['admin', 'manager']);
          break;
        case 'age':
          before[field] = faker.number.int({ min: 18, max: 40 });
          after[field] = faker.number.int({ min: 41, max: 70 });
          break;
      }
    }

    return {
      audit_log_id: undefined, // injected
      entity_type: faker.helpers.arrayElement(['user', 'project', 'order']),
      entity_id: faker.string.uuid(),
      human_identifier: faker.person.fullName(),
      actor_type: undefined, // injected
      actor_id: undefined, // injected
      action: faker.helpers.arrayElement(['create', 'update', 'delete']),
      message: faker.word.words(),
      reason: faker.word.words(),
      changes: {
        summary: {
          fields: changedFields,
          count: changedFields.length,
        },
        snapshot: {
          before,
          after,
        },
      },
      created_at: new Date(),
    } as IAuditLog;
  }

  /**
   * Generates and persists a single audit log record.
   *
   * Factory default options are merged with the provided insert options.
   * Provided options take precedence over factory defaults.
   *
   * @returns Result of the insert operation.
   */
  async create() {
    const createRepository = new CreateRepository(this.database, this.options);
    return await createRepository.handle(this.makeOne());
  }

  /**
   * Generates and persists multiple audit log records.
   *
   * Factory default options are merged with the provided bulk write options.
   * Provided options take precedence over factory defaults.
   *
   * @param count - Number of audit log records to generate.
   * @returns Result of the bulk insert operation.
   */
  async createMany(count: number) {
    const createManyRepository = new CreateManyRepository(this.database, this.options);
    return await createManyRepository.handle(this.makeMany(count));
  }
}