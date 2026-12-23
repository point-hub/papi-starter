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
  feature: 'Update',
  layer: 'Test',
});

describe('update an example', async () => {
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
    const responseExampleFactory = await new ExampleFactory(mongoTestService.database).create();

    const response = await request(app)
      .patch(`/v1/master/examples/${responseExampleFactory.inserted_id}`)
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
    const responseExampleFactory = await new ExampleFactory(mongoTestService.database).create();

    const data: IExample = {
      name: faker.person.fullName(),
      gender: faker.person.sex(),
      composite_unique_1: faker.person.fullName(),
      composite_unique_2: faker.person.fullName(),
    };

    const response = await request(app)
      .patch(`/v1/master/examples/${responseExampleFactory.inserted_id}`)
      .set('Authorization', `Bearer ${unauthorizedUser.accessToken}`)
      .set('Idempotency-Key', faker.string.uuid())
      .send(data);

    // expect http response
    expect(response.statusCode).toEqual(403);

    // expect response json
    expect(response.body.code).toStrictEqual(403);
    expect(response.body.message).toStrictEqual(ERROR_MESSAGES.FORBIDDEN);
  });

  it('F.3. fails when required field are missing ', async () => {
    const responseExampleFactory = await new ExampleFactory(mongoTestService.database).create();

    const response = await request(app)
      .patch(`/v1/master/examples/${responseExampleFactory.inserted_id}`)
      .set('Authorization', `Bearer ${authorizedUser.accessToken}`)
      .set('Idempotency-Key', faker.string.uuid())
      .send({
        name: null,
        composite_unique_1: null,
        composite_unique_2: null,
      });

    // expect http response
    expect(response.statusCode).toEqual(422);

    // expect response json
    expect(response.body.code).toStrictEqual(422);
    expect(response.body.message).toStrictEqual(ERROR_MESSAGES.VALIDATION_FAILED);
    expect(response.body.errors).toStrictEqual({
      name: ['The name field is required.'],
      composite_unique_1: ['The composite_unique_1 field is required.'],
      composite_unique_2: ['The composite_unique_2 field is required.'],
    });
  });

  it('F.4. fails when a unique database field already exists', async () => {
    const nameDuplicate = faker.person.fullName();

    const exampleFactory = new ExampleFactory(mongoTestService.database);

    // seed data to compare later
    await exampleFactory.state({ name: nameDuplicate }).create();

    // seed data to edit the name to the same name as above
    const responseExampleFactory = await exampleFactory.state({ name: faker.person.fullName() }).create();

    const data: IExample = {
      name: nameDuplicate,
      gender: faker.person.sex(),
      composite_unique_1: faker.person.fullName(),
      composite_unique_2: faker.person.fullName(),
    };

    const response = await request(app)
      .patch(`/v1/master/examples/${responseExampleFactory.inserted_id}`)
      .set('Authorization', `Bearer ${authorizedUser.accessToken}`)
      .set('Idempotency-Key', faker.string.uuid())
      .send(data);

    // expect http response
    expect(response.statusCode).toEqual(422);

    // expect response json
    expect(response.body.code).toStrictEqual(422);
    expect(response.body.message).toStrictEqual(ERROR_MESSAGES.VALIDATION_FAILED);
    expect(response.body.errors).toStrictEqual({
      'name': ['The name field must be unique.'],
    });
  });

  it('S.1. succeeds', async () => {
    const responseExampleFactory = await new ExampleFactory(mongoTestService.database).createMany(2);
    const [targetId, otherId] = responseExampleFactory.inserted_ids;

    // snapshot of the record that must NOT change
    const otherBefore = await mongoTestService.service.retrieveOne<IExample>(EXAMPLES_MODULE.COLLECTION, otherId, {
      findOneOptions: {},
      objectIdFields: EXAMPLES_MODULE.OBJECT_ID_FIELDS,
    });

    const updateData = {
      name: faker.person.fullName(),
      composite_unique_1: faker.person.fullName(),
      composite_unique_2: faker.person.fullName(),
      age: faker.number.int({ min: 17, max: 100 }),
      gender: faker.person.sex(),
      optional_unique: faker.person.fullName(),
      optional_composite_unique_1: faker.person.fullName(),
      optional_composite_unique_2: faker.person.fullName(),
    };

    const response = await request(app)
      .patch(`/v1/master/examples/${targetId}`)
      .set('Authorization', `Bearer ${authorizedUser.accessToken}`)
      .set('Idempotency-Key', faker.string.uuid())
      .send(updateData);

    // expect http response
    expect(response.statusCode).toEqual(200);

    // expect response json
    expect(response.body).toStrictEqual({
      matched_count: 1,
      modified_count: 1,
    });

    // expect recorded data
    const exampleRecord = await mongoTestService.service.retrieveOne<IExample>(EXAMPLES_MODULE.COLLECTION, targetId, {
      findOneOptions: {},
      objectIdFields: EXAMPLES_MODULE.OBJECT_ID_FIELDS,
    });

    expect(exampleRecord?.name).toStrictEqual(updateData.name);
    expect(exampleRecord?.composite_unique_1).toStrictEqual(updateData.composite_unique_1);
    expect(exampleRecord?.composite_unique_2).toStrictEqual(updateData.composite_unique_2);
    expect(exampleRecord?.age).toStrictEqual(updateData.age);
    expect(exampleRecord?.gender).toStrictEqual(updateData.gender);
    expect(exampleRecord?.optional_unique).toStrictEqual(updateData.optional_unique);
    expect(exampleRecord?.optional_composite_unique_1).toStrictEqual(updateData.optional_composite_unique_1);
    expect(exampleRecord?.optional_composite_unique_2).toStrictEqual(updateData.optional_composite_unique_2);

    // expect another data unmodified
    const otherAfter = await mongoTestService.service.retrieveOne<IExample>(EXAMPLES_MODULE.COLLECTION, otherId, {
      findOneOptions: {},
      objectIdFields: EXAMPLES_MODULE.OBJECT_ID_FIELDS,
    });
    expect(otherAfter).toStrictEqual(otherBefore);
  });
});
