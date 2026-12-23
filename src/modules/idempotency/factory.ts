import { createHash } from 'node:crypto';

import { faker } from '@faker-js/faker';
import { BaseFactory } from '@point-hub/papi';
import type { Db } from 'mongodb';

import { type IIdempotency } from './entities/entity';
import { CreateRepository } from './repositories/create.repository';
import { CreateManyRepository } from './repositories/create-many.repository';

const TTL_MS = 24 * 60 * 60 * 1000; // matches the 24h expiry

/**
 * Factory for generating and persisting idempotency test data.
 *
 * Generates records matching the idempotency collection schema:
 * a composite `_id` (userId:scope:key), a request hash, timestamps,
 * and the stored response of a completed request.
 */
export default class IdempotencyFactory extends BaseFactory<IIdempotency> {
  /**
   * Creates an idempotency factory.
   *
   * @param database - MongoDB database instance.
   * @param options - Default options passed to repository operations.
   */
  constructor(public database: Db, public options?: Record<string, unknown>) {
    super();
  }

  /**
   * Generates a fake idempotency record for a completed request.
   *
   * `_id` is a composite `userId:scope:key`, so the same user, scope and
   * key can only exist once. `expires_at` is a real Date so the TTL index
   * can delete the document.
   *
   * @returns Generated idempotency data.
   */
  definition() {
    const userId = faker.database.mongodbObjectId();
    const scope = faker.helpers.arrayElement(['suppliers', 'invoices', 'payment-orders']);
    const key = faker.string.uuid();

    const requestBody = { name: faker.company.name(), phone: faker.phone.number() };
    const createdAt = new Date();

    return {
      _id: `${userId}:${scope}:${key}`,
      request_hash: createHash('sha256').update(JSON.stringify(requestBody)).digest('hex'),
      created_at: createdAt,
      expires_at: new Date(createdAt.getTime() + TTL_MS),
      response: {
        status: faker.helpers.arrayElement([200, 201]),
        body: { data: { _id: faker.database.mongodbObjectId(), ...requestBody } },
      },
    } as IIdempotency;
  }

  /**
   * Generates and persists a single idempotency record.
   *
   * @returns Result of the insert operation.
   */
  async create() {
    const createRepository = new CreateRepository(this.database, this.options);
    return await createRepository.handle(this.makeOne());
  }

  /**
   * Generates and persists multiple idempotency records.
   *
   * @param count - Number of records to generate.
   * @returns Result of the bulk insert operation.
   */
  async createMany(count: number) {
    const createManyRepository = new CreateManyRepository(this.database, this.options);
    return await createManyRepository.handle(this.makeMany(count));
  }
}