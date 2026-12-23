import { isValidDate } from '@point-hub/express-utils';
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
  feature: 'RetrieveMany',
  layer: 'Test',
});

describe('retrieve all examples', async () => {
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
        permissions: ['examples:read'],
      });

      unauthorizedUser = await testService.createAuthUserAndGetAccessToken({
        permissions: [],
      });
    } catch (error) {
      log.error('Failed to create user.', { data: error });
    }
  });

  it('F.1. fails when the user is not authenticated', async () => {
    const response = await request(app)
      .get('/v1/master/examples')
      .set('Authorization', 'Bearer');

    // expect http response
    expect(response.statusCode).toEqual(401);

    // expect response json
    expect(response.body.code).toStrictEqual(401);
    expect(response.body.message).toStrictEqual(ERROR_MESSAGES.UNAUTHENTICATED);
  });

  it('F.2. fails when the user is not authorized', async () => {
    const response = await request(app)
      .get('/v1/master/examples')
      .set('Authorization', `Bearer ${unauthorizedUser.accessToken}`);

    // expect http response
    expect(response.statusCode).toEqual(403);

    // expect response json
    expect(response.body.code).toStrictEqual(403);
    expect(response.body.message).toStrictEqual(ERROR_MESSAGES.FORBIDDEN);
  });

  it('S.1. succeeds', async () => {
    const exampleFactory = new ExampleFactory(mongoTestService.database);
    await exampleFactory.createMany(3);

    const examples = await mongoTestService.service
      .retrievePaginated<IExample>(EXAMPLES_MODULE.COLLECTION,
        [],
        { objectIdFields: EXAMPLES_MODULE.OBJECT_ID_FIELDS },
      );

    const response = await request(app)
      .get('/v1/master/examples')
      .set('Authorization', `Bearer ${authorizedUser.accessToken}`);

    // expect http response
    expect(response.statusCode).toEqual(200);

    // expect response json
    expect(response.body.data.length).toStrictEqual(3);
    expect(response.body.data[0]._id).toBeDefined();
    expect(response.body.data[0].name).toStrictEqual(examples.data[0].name);
    expect(isValidDate(response.body.data[0].created_at)).toBeTruthy();
    expect(response.body.data[1].name).toStrictEqual(examples.data[1].name);
    expect(response.body.data[2].name).toStrictEqual(examples.data[2].name);

    expect(response.body.pagination.page).toStrictEqual(1);
    expect(response.body.pagination.page_size).toStrictEqual(10);
    expect(response.body.pagination.page_count).toStrictEqual(1);
    expect(response.body.pagination.total_document).toStrictEqual(3);
  });

  it('S.2. succeeds in sorting data in ascending order', async () => {
    const exampleFactory = new ExampleFactory(mongoTestService.database);
    const data = [
      { name: 'John Doe' },
      { name: 'Charles' },
      { name: 'Jane' },
    ];
    exampleFactory.sequence(data);
    await exampleFactory.createMany(3);

    const response = await request(app)
      .get('/v1/master/examples')
      .set('Authorization', `Bearer ${authorizedUser.accessToken}`)
      .query({
        sort: 'name',
      });

    // expect http response
    expect(response.statusCode).toEqual(200);

    // expect response json
    expect(response.body.data.length).toStrictEqual(3);
    expect(response.body.data[0].name).toStrictEqual(data[1].name); // Charles
    expect(response.body.data[1].name).toStrictEqual(data[2].name); // Jane
    expect(response.body.data[2].name).toStrictEqual(data[0].name); // John Doe

    expect(response.body.pagination.page).toStrictEqual(1);
    expect(response.body.pagination.page_size).toStrictEqual(10);
    expect(response.body.pagination.page_count).toStrictEqual(1);
    expect(response.body.pagination.total_document).toStrictEqual(3);
  });

  it('S.3. succeeds in sorting data in descending order', async () => {
    const exampleFactory = new ExampleFactory(mongoTestService.database);
    const data = [
      { name: 'John Doe' },
      { name: 'Charles' },
      { name: 'Jane' },
    ];
    exampleFactory.sequence(data);
    await exampleFactory.createMany(3);

    const response = await request(app)
      .get('/v1/master/examples')
      .set('Authorization', `Bearer ${authorizedUser.accessToken}`)
      .query({
        sort: '-name',
      });

    // expect http response
    expect(response.statusCode).toEqual(200);

    // expect response json
    expect(response.body.data.length).toStrictEqual(3);
    expect(response.body.data[0].name).toStrictEqual(data[0].name); // John Doe
    expect(response.body.data[1].name).toStrictEqual(data[2].name); // Jane
    expect(response.body.data[2].name).toStrictEqual(data[1].name); // Charles

    expect(response.body.pagination.page).toStrictEqual(1);
    expect(response.body.pagination.page_size).toStrictEqual(10);
    expect(response.body.pagination.page_count).toStrictEqual(1);
    expect(response.body.pagination.total_document).toStrictEqual(3);
  });

  it('S.4. succeeds in navigating pagination', async () => {
    const exampleFactory = new ExampleFactory(mongoTestService.database);
    await exampleFactory.createMany(3);

    const examples = await mongoTestService.service
      .retrievePaginated<IExample>(EXAMPLES_MODULE.COLLECTION,
        [],
        { objectIdFields: EXAMPLES_MODULE.OBJECT_ID_FIELDS },
      );

    const response = await request(app)
      .get('/v1/master/examples')
      .set('Authorization', `Bearer ${authorizedUser.accessToken}`)
      .query({
        page: 2,
        page_size: 2,
      });

    // expect http response
    expect(response.statusCode).toEqual(200);

    // expect response json
    expect(response.body.data.length).toStrictEqual(1);
    expect(response.body.data[0].name).toStrictEqual(examples.data[2].name);

    expect(response.body.pagination.page).toStrictEqual(2);
    expect(response.body.pagination.page_size).toStrictEqual(2);
    expect(response.body.pagination.page_count).toStrictEqual(2);
    expect(response.body.pagination.total_document).toStrictEqual(3);
  });

  it('S.5. succeeds in choosing fields', async () => {
    const exampleFactory = new ExampleFactory(mongoTestService.database);
    await exampleFactory.createMany(3);

    const examples = await mongoTestService.service
      .retrievePaginated<IExample>(EXAMPLES_MODULE.COLLECTION,
        [],
        { objectIdFields: EXAMPLES_MODULE.OBJECT_ID_FIELDS },
      );

    const response = await request(app)
      .get('/v1/master/examples')
      .set('Authorization', `Bearer ${authorizedUser.accessToken}`)
      .query({
        fields: '_id,name',
      });

    // expect http response
    expect(response.statusCode).toEqual(200);

    // expect response json
    expect(response.body.data.length).toStrictEqual(3);
    expect(response.body.data[0]._id).toBeDefined();
    expect(response.body.data[1]._id).toBeDefined();
    expect(response.body.data[2]._id).toBeDefined();
    expect(response.body.data[0].name).toStrictEqual(examples.data[0].name);
    expect(response.body.data[1].name).toStrictEqual(examples.data[1].name);
    expect(response.body.data[2].name).toStrictEqual(examples.data[2].name);
    expect(response.body.data[0].age).toBeUndefined();
    expect(response.body.data[1].age).toBeUndefined();
    expect(response.body.data[2].age).toBeUndefined();
    expect(response.body.data[0].created_at).toBeUndefined();
    expect(response.body.data[1].created_at).toBeUndefined();
    expect(response.body.data[2].created_at).toBeUndefined();

    expect(response.body.pagination.page).toStrictEqual(1);
    expect(response.body.pagination.page_size).toStrictEqual(10);
    expect(response.body.pagination.page_count).toStrictEqual(1);
    expect(response.body.pagination.total_document).toStrictEqual(3);
  });
});
