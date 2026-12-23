import { MongoTestService } from '@point-hub/papi';
import { afterAll, beforeAll } from 'bun:test';

import mongoConfig from '@/config/mongodb';

import { TestUtils } from './utils';

/**
 * MongoDB test service instance used to manage the integration test database.
 */
export const mongoTestService = new MongoTestService(
  mongoConfig.uri,
  mongoConfig.name,
);

/**
 * Initializes the MongoDB test database before running the test suite.
 *
 * Performs the following operations:
 * 1. Opens the database connection.
 * 2. Drops the existing test database.
 * 3. Creates collections using the schemas provided by TestUtils.
 *
 * The setup hook has a timeout of 10 seconds.
 */
beforeAll(async () => {
  console.info(`initiate database connection ${mongoConfig.name}`);
  await mongoTestService.open();

  console.info(`drop database ${mongoConfig.name}`);
  await mongoTestService.dropDatabase();

  console.info('generate database collection schema');
  await mongoTestService.createCollections(await TestUtils.getSchema());
}, 10_000);

/**
 * Closes the MongoDB connection after the test suite finishes.
 */
afterAll(async () => {
  console.info('close database connection');
  await mongoTestService.close();
});