import { isValidDate } from '@point-hub/express-utils';
import { beforeAll, beforeEach, describe, expect, it } from 'bun:test';
import type { Express } from 'express';
import request from 'supertest';

import { createApp } from '@/app';
import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import { type IAuthUserWithTokenResponse, TestService } from '@/modules/_shared/services/test.service';
import { logger } from '@/modules/_shared/utils/logger.utils';
import UserFactory from '@/modules/users/factory';
import { mongoTestService } from '@/test/setup';

import { EXAMPLES_MODULE } from '../constants';
import type { IExample } from '../entities/entity';
import ExampleFactory from '../factory';

const log = logger.withContext({
  module: 'examples',
  feature: 'Retrieve',
  layer: 'Test',
});

describe('retrieve an example', async () => {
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
    const userFactory = new UserFactory(mongoTestService.database);
    const responseUserFactory = await userFactory.create();

    const exampleFactory = new ExampleFactory(mongoTestService.database);
    exampleFactory.state({ created_by_id: responseUserFactory.inserted_id });
    const responseExampleFactory = await exampleFactory.create();

    const response = await request(app)
      .get(`/v1/master/examples/${responseExampleFactory.inserted_id}`)
      .set('Authorization', 'Bearer');

    // expect http response
    expect(response.statusCode).toEqual(401);

    // expect response json
    expect(response.body.code).toStrictEqual(401);
    expect(response.body.message).toStrictEqual(ERROR_MESSAGES.UNAUTHENTICATED);
  });

  it('F.2. fails when the user is not authorized', async () => {
    const userFactory = new UserFactory(mongoTestService.database);
    const responseUserFactory = await userFactory.create();

    const exampleFactory = new ExampleFactory(mongoTestService.database);
    exampleFactory.state({ created_by_id: responseUserFactory.inserted_id });
    const responseExampleFactory = await exampleFactory.create();

    const response = await request(app)
      .get(`/v1/master/examples/${responseExampleFactory.inserted_id}`)
      .set('Authorization', `Bearer ${unauthorizedUser.accessToken}`);

    // expect http response
    expect(response.statusCode).toEqual(403);

    // expect response json
    expect(response.body.code).toStrictEqual(403);
    expect(response.body.message).toStrictEqual(ERROR_MESSAGES.FORBIDDEN);
  });

  it('S.1. succeeds', async () => {
    const userFactory = new UserFactory(mongoTestService.database);
    const responseUserFactory = await userFactory.create();

    const exampleFactory = new ExampleFactory(mongoTestService.database);
    exampleFactory.state({ created_by_id: responseUserFactory.inserted_id });
    const responseExampleFactory = await exampleFactory.createMany(3);

    const examples = await mongoTestService.service
      .retrievePaginated<IExample>(EXAMPLES_MODULE.COLLECTION,
        [],
        { objectIdFields: EXAMPLES_MODULE.OBJECT_ID_FIELDS },
      );

    const response = await request(app)
      .get(`/v1/master/examples/${responseExampleFactory.inserted_ids[1]}`)
      .set('Authorization', `Bearer ${authorizedUser.accessToken}`);

    // expect http response
    expect(response.statusCode).toEqual(200);

    // expect response json
    expect(response.body._id).toBeDefined();
    expect(response.body.name).toStrictEqual(examples.data[1].name);
    expect(response.body.age).toStrictEqual(examples.data[1].age);
    expect(response.body.gender).toStrictEqual(examples.data[1].gender);
    expect(isValidDate(response.body.created_at)).toBeTruthy();
  });
});
