import { faker } from '@faker-js/faker';
import { beforeAll, beforeEach, describe, expect, it } from 'bun:test';
import type { Express } from 'express';
import { ObjectId } from 'mongodb';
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
  feature: 'Restore',
  layer: 'Test',
});

describe('restore an example', async () => {
  let app: Express;
  let authorizedUser: IAuthUserWithTokenResponse;
  let unauthorizedUser: IAuthUserWithTokenResponse;

  const retrieveExample = (id: string) =>
    mongoTestService.service.retrieveOne<IExample>(EXAMPLES_MODULE.COLLECTION, id, {
      objectIdFields: EXAMPLES_MODULE.OBJECT_ID_FIELDS,
    });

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
        permissions: ['examples:update'],
      });

      unauthorizedUser = await testService.createAuthUserAndGetAccessToken({
        permissions: [],
      });
    } catch (error) {
      log.error('Failed to create user.', { data: error });
    }
  });

  it('F.1. fails when the user is not authenticated', async () => {
    const responseExampleFactory = await new ExampleFactory(mongoTestService.database)
      .state({ is_archived: true })
      .create();

    const response = await request(app)
      .post(`/v1/master/examples/${responseExampleFactory.inserted_id}/restore`)
      .set('Authorization', 'Bearer')
      .set('Idempotency-Key', faker.string.uuid())
      .send();

    // expect http response
    expect(response.statusCode).toEqual(401);

    // expect response json
    expect(response.body.code).toStrictEqual(401);
    expect(response.body.message).toStrictEqual(ERROR_MESSAGES.UNAUTHENTICATED);
  });

  it('F.2. fails when the user is not authorized', async () => {
    const responseExampleFactory = await new ExampleFactory(mongoTestService.database)
      .state({ is_archived: true })
      .create();

    const response = await request(app)
      .post(`/v1/master/examples/${responseExampleFactory.inserted_id}/restore`)
      .set('Authorization', `Bearer ${unauthorizedUser.accessToken}`)
      .set('Idempotency-Key', faker.string.uuid())
      .send();

    // expect http response
    expect(response.statusCode).toEqual(403);

    // expect response json
    expect(response.body.code).toStrictEqual(403);
    expect(response.body.message).toStrictEqual(ERROR_MESSAGES.FORBIDDEN);

    // expect record is still archived
    const exampleRecord = await retrieveExample(responseExampleFactory.inserted_id);
    expect(exampleRecord?.is_archived).toStrictEqual(true);
  });

  it('F.3. fails when the example does not exist', async () => {
    const response = await request(app)
      .post(`/v1/master/examples/${new ObjectId().toString()}/restore`)
      .set('Authorization', `Bearer ${authorizedUser.accessToken}`)
      .set('Idempotency-Key', faker.string.uuid())
      .send();

    // expect http response
    expect(response.statusCode).toEqual(404);

    // expect response json
    expect(response.body.code).toStrictEqual(404);
    expect(response.body.message).toStrictEqual(ERROR_MESSAGES.NOT_FOUND);
  });

  it('F.4. fails when the example is not archived', async () => {
    const responseExampleFactory = await new ExampleFactory(mongoTestService.database)
      .state({ is_archived: false })
      .create();

    const exampleBefore = await retrieveExample(responseExampleFactory.inserted_id);

    const response = await request(app)
      .post(`/v1/master/examples/${responseExampleFactory.inserted_id}/restore`)
      .set('Authorization', `Bearer ${authorizedUser.accessToken}`)
      .set('Idempotency-Key', faker.string.uuid())
      .send();

    // expect http response
    expect(response.statusCode).toEqual(409);

    // expect response json
    expect(response.body.code).toStrictEqual(409);
    expect(response.body.message).toStrictEqual(ERROR_MESSAGES.CONFLICT);

    // expect record is unmodified
    const exampleAfter = await retrieveExample(responseExampleFactory.inserted_id);
    expect(exampleAfter).toStrictEqual(exampleBefore);
  });

  it('S.1. succeeds', async () => {
    const responseExampleFactory = await new ExampleFactory(mongoTestService.database)
      .state({ is_archived: true })
      .createMany(2);
    const [targetId, otherId] = responseExampleFactory.inserted_ids;

    // snapshot of the record that must NOT change (still archived)
    const otherBefore = await retrieveExample(otherId);

    const response = await request(app)
      .post(`/v1/master/examples/${targetId}/restore`)
      .set('Authorization', `Bearer ${authorizedUser.accessToken}`)
      .set('Idempotency-Key', faker.string.uuid())
      .send();

    // expect http response
    expect(response.statusCode).toEqual(200);

    // expect response json
    expect(response.body).toStrictEqual({
      matched_count: 1,
      modified_count: 1,
    });

    // expect recorded data
    const exampleRecord = await retrieveExample(targetId);
    expect(exampleRecord?.is_archived).toStrictEqual(false);

    // expect another data unmodified (still archived)
    const otherAfter = await retrieveExample(otherId);
    expect(otherAfter).toStrictEqual(otherBefore);
    expect(otherAfter?.is_archived).toStrictEqual(true);
  });
});