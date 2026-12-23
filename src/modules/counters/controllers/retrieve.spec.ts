import { beforeAll, beforeEach, describe, expect, it } from 'bun:test';
import type { Express } from 'express';
import request from 'supertest';

import { createApp } from '@/app';
import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import { type IAuthUserWithTokenResponse, TestService } from '@/modules/_shared/services/test.service';
import UserFactory from '@/modules/users/factory';
import { mongoTestService } from '@/test/setup';

import CounterFactory from '../factory';

describe('retrieve an counter', async () => {
  let app: Express;
  let authorizedUser: IAuthUserWithTokenResponse;

  beforeAll(async () => {
    app = await createApp({
      mongoClient: mongoTestService.client,
      database: mongoTestService.database,
    });
  });

  beforeEach(async () => {
    await mongoTestService.reset();

    const testService = new TestService(mongoTestService.database);
    authorizedUser = await testService.createAuthUserAndGetAccessToken({
      permissions: [],
    });
  });

  it('E.1. fails when the user is not authenticated', async () => {
    const response = await request(app)
      .get('/v1/counters/by-name')
      .set('Authorization', 'Bearer');

    // expect http response
    expect(response.statusCode).toEqual(401);

    // expect response json
    expect(response.body.code).toStrictEqual(401);
    expect(response.body.message).toStrictEqual(ERROR_MESSAGES.UNAUTHENTICATED);
  });

  it('S.1. succeeds', async () => {
    const userFactory = new UserFactory(mongoTestService.database);
    await userFactory.create();

    const counterFactory = new CounterFactory(mongoTestService.database);
    await counterFactory.state({
      name: 'sales',
      template: 'INVOICE/<seq>/<yyyy><mm>',
      seq: 0,
      seq_pad: 4,
    }).create();

    const date = new Date();

    const response = await request(app)
      .get('/v1/counters/by-name')
      .set('Authorization', `Bearer ${authorizedUser.accessToken}`)
      .query({
        name: 'sales',
        date: date,
      });

    // expect http response
    expect(response.statusCode).toEqual(200);

    // expect response json
    expect(response.body._id).toBeDefined();
    expect(response.body.value).toStrictEqual(`INVOICE/0001/${new Date(date).getFullYear()}${(new Date(date).getMonth() + 1)}`);
  });
});
