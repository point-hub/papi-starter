import { faker } from '@faker-js/faker';
import { beforeAll, beforeEach, describe, expect, it } from 'bun:test';
import type { Express } from 'express';
import request from 'supertest';

import { createApp } from '@/app';
import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import { type IAuthUserWithTokenResponse, TestService } from '@/modules/_shared/services/test.service';
import { logger } from '@/modules/_shared/utils/logger.utils';
import { mongoTestService } from '@/test/setup';

import { EXAMPLES_MODULE } from '../constants';
import type { IExample } from '../entities/entity';
import ExampleFactory from '../factory';

const log = logger.withContext({
  module: 'examples',
  feature: 'Delete',
  layer: 'Test',
});

describe('delete an example', async () => {
  let app: Express;
  let authorizedUser: IAuthUserWithTokenResponse;
  let unauthorizedUser: IAuthUserWithTokenResponse;

  beforeAll(async () => {
    app = await createApp({
      mongoClient: mongoTestService.client,
      database: mongoTestService.database,
    });
  });

  beforeEach(async () => {
    await mongoTestService.reset();
    const testService = new TestService(mongoTestService.database);
    await testService.seedCounters();

    try {
      authorizedUser = await testService.createAuthUserAndGetAccessToken({
        permissions: ['examples:delete'],
      });

      unauthorizedUser = await testService.createAuthUserAndGetAccessToken({
        permissions: [],
      });
    } catch (error) {
      log.error('Failed to create user.', { data: error });
    }
  });

  it('F.1. fails when the user is not authenticated', async () => {
    const exampleFactory = new ExampleFactory(mongoTestService.database);
    const responseExampleFactory = await exampleFactory.createMany(3);

    const response = await request(app)
      .delete(`/v1/master/examples/${responseExampleFactory.inserted_ids[0]}`)
      .set('Authorization', 'Bearer')
      .set('Idempotency-Key', faker.string.uuid());

    // expect http response
    expect(response.statusCode).toEqual(401);

    // expect response json
    expect(response.body.code).toStrictEqual(401);
    expect(response.body.message).toStrictEqual(ERROR_MESSAGES.UNAUTHENTICATED);

    // expect recorded data
    const exampleRecords = await mongoTestService.service
      .retrievePaginated<IExample>(EXAMPLES_MODULE.COLLECTION,
        [],
        { objectIdFields: EXAMPLES_MODULE.OBJECT_ID_FIELDS },
      );

    expect(exampleRecords.data.length).toStrictEqual(3);
  });

  it('F.2. fails when the user is not authorized', async () => {
    const exampleFactory = new ExampleFactory(mongoTestService.database);
    const responseExampleFactory = await exampleFactory.createMany(3);

    const response = await request(app)
      .delete(`/v1/master/examples/${responseExampleFactory.inserted_ids[0]}`)
      .set('Authorization', `Bearer ${unauthorizedUser.accessToken}`)
      .set('Idempotency-Key', faker.string.uuid())
      .send();

    // expect http response
    expect(response.statusCode).toEqual(403);

    // expect response json
    expect(response.body.code).toStrictEqual(403);
    expect(response.body.message).toStrictEqual(ERROR_MESSAGES.FORBIDDEN);

    // expect recorded data
    const exampleRecords = await mongoTestService.service
      .retrievePaginated<IExample>(EXAMPLES_MODULE.COLLECTION,
        [],
        { objectIdFields: EXAMPLES_MODULE.OBJECT_ID_FIELDS },
      );
    expect(exampleRecords.data.length).toStrictEqual(3);
  });

  it('S.1. succeeds', async () => {
    const exampleFactory = new ExampleFactory(mongoTestService.database);
    const responseExampleFactory = await exampleFactory.createMany(3);

    const response = await request(app)
      .delete(`/v1/master/examples/${responseExampleFactory.inserted_ids[1]}`)
      .set('Authorization', `Bearer ${authorizedUser.accessToken}`)
      .set('Idempotency-Key', faker.string.uuid());

    // expect http response
    expect(response.statusCode).toEqual(200);

    // expect response json
    expect(response.body).toStrictEqual({ deleted_count: 1 });

    // expect recorded data
    const exampleRecord = await mongoTestService.service.retrieveOne<IExample>('examples', responseExampleFactory.inserted_ids[1]);
    expect(exampleRecord).toBeNull();

    const exampleRecords = await mongoTestService.service
      .retrievePaginated<IExample>(EXAMPLES_MODULE.COLLECTION,
        [],
        { objectIdFields: EXAMPLES_MODULE.OBJECT_ID_FIELDS },
      );
    expect(exampleRecords.data.length).toStrictEqual(2);
  });
});
