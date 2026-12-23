import { faker } from '@faker-js/faker';
import { isValidDate } from '@point-hub/express-utils';
import { beforeAll, beforeEach, describe, expect, it } from 'bun:test';
import type { Express } from 'express';
import request from 'supertest';

import { createApp } from '@/app';
import { ERROR_MESSAGES } from '@/modules/_shared/constants/error.constants';
import { type IAuthUserWithTokenResponse, TestService } from '@/modules/_shared/services/test.service';
import { logger } from '@/modules/_shared/utils/logger.utils';
import { COUNTERS_MODULE } from '@/modules/counters/constants';
import type { IRetrieveOutput as ICounterRetrieveOutput } from '@/modules/counters/repositories/retrieve.repository';
import { mongoTestService } from '@/test/setup';

import { EXAMPLES_MODULE } from '../constants';
import type { IExample } from '../entities/entity';
import ExampleFactory from '../factory';
import type { IRetrieveOutput } from '../repositories/retrieve.repository';

const log = logger.withContext({
  module: 'examples',
  feature: 'Create',
  layer: 'Test',
});

describe('create an example', async () => {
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
        permissions: ['examples:create'],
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
      .post('/v1/master/examples')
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
    const data: IExample = {
      code: 'EXAMPLE/' + faker.number.int({ min: 1, max: 99999 }).toString().padStart(5, '0'),
      name: faker.person.fullName(),
      gender: faker.person.sex(),
      composite_unique_1: faker.person.fullName(),
      composite_unique_2: faker.person.fullName(),
    };

    const response = await request(app)
      .post('/v1/master/examples')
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
    const data = {};

    const response = await request(app)
      .post('/v1/master/examples')
      .set('Authorization', `Bearer ${authorizedUser.accessToken}`)
      .set('Idempotency-Key', faker.string.uuid())
      .send(data);

    // expect http response
    expect(response.statusCode).toEqual(422);

    // expect response json
    expect(response.body.code).toStrictEqual(422);
    expect(response.body.message).toStrictEqual(ERROR_MESSAGES.VALIDATION_FAILED);
    expect(response.body.errors).toStrictEqual({
      code: ['The code field is required.'],
      name: ['The name field is required.'],
      gender: ['The gender field is required.'],
      composite_unique_1: ['The composite_unique_1 field is required.'],
      composite_unique_2: ['The composite_unique_2 field is required.'],
    });
  });

  it('F.4.1. fails when a unique database field already exists', async () => {
    const nameDuplicate = faker.person.fullName();

    const exampleFactory = new ExampleFactory(mongoTestService.database);
    exampleFactory.state({ name: nameDuplicate });
    await exampleFactory.create();

    const data: IExample = {
      code: 'EXAMPLE/' + faker.number.int({ min: 1, max: 99999 }).toString().padStart(5, '0'),
      name: nameDuplicate,
      gender: faker.person.sex(),
      composite_unique_1: faker.person.fullName(),
      composite_unique_2: faker.person.fullName(),
    };

    const response = await request(app)
      .post('/v1/master/examples')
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

  it('F.4.2. fails when a composite unique database record already exists', async () => {
    const compositeDuplicate1 = faker.person.fullName();
    const compositeDuplicate2 = faker.person.fullName();

    const exampleFactory = new ExampleFactory(mongoTestService.database);
    exampleFactory.state({ composite_unique_1: compositeDuplicate1, composite_unique_2: compositeDuplicate2 });
    await exampleFactory.create();

    const data: IExample = {
      code: 'EXAMPLE/' + faker.number.int({ min: 1, max: 99999 }).toString().padStart(5, '0'),
      name: faker.person.fullName(),
      gender: faker.person.sex(),
      composite_unique_1: compositeDuplicate1,
      composite_unique_2: compositeDuplicate2,
    };

    const response = await request(app)
      .post('/v1/master/examples')
      .set('Authorization', `Bearer ${authorizedUser.accessToken}`)
      .set('Idempotency-Key', faker.string.uuid())
      .send(data);

    // expect http response
    expect(response.statusCode).toEqual(422);

    // expect response json
    expect(response.body.code).toStrictEqual(422);
    expect(response.body.message).toStrictEqual(ERROR_MESSAGES.VALIDATION_FAILED);
    expect(response.body.errors).toStrictEqual({
      'composite_unique_1': ['The combination of composite_unique_1, composite_unique_2 field must be unique.'],
      'composite_unique_2': ['The combination of composite_unique_1, composite_unique_2 field must be unique.'],
    });
  });

  it('F.4.3. fails when validating unique database fields with undefined values', async () => {
    const optionalDuplicate = faker.person.fullName();

    const exampleFactory = new ExampleFactory(mongoTestService.database);
    exampleFactory.state({ optional_unique: optionalDuplicate });
    await exampleFactory.create();

    const data: IExample = {
      code: 'EXAMPLE/' + faker.number.int({ min: 1, max: 99999 }).toString().padStart(5, '0'),
      name: faker.person.fullName(),
      gender: faker.person.sex(),
      composite_unique_1: faker.person.fullName(),
      composite_unique_2: faker.person.fullName(),
      optional_unique: optionalDuplicate,
    };

    const response = await request(app)
      .post('/v1/master/examples')
      .set('Authorization', `Bearer ${authorizedUser.accessToken}`)
      .set('Idempotency-Key', faker.string.uuid())
      .send(data);

    // expect http response
    expect(response.statusCode).toEqual(422);

    // expect response json
    expect(response.body.code).toStrictEqual(422);
    expect(response.body.message).toStrictEqual(ERROR_MESSAGES.VALIDATION_FAILED);
    expect(response.body.errors).toStrictEqual({
      'optional_unique': ['The optional_unique field must be unique.'],
    });
  });

  it('F.4.4. fails when validating composite unique database fields with undefined values', async () => {
    const compositeDuplicate1 = faker.person.fullName();
    const compositeDuplicate2 = faker.person.fullName();

    const exampleFactory = new ExampleFactory(mongoTestService.database);
    exampleFactory.state({ optional_composite_unique_1: compositeDuplicate1, optional_composite_unique_2: compositeDuplicate2 });
    await exampleFactory.create();

    const data: IExample = {
      code: 'EXAMPLE/' + faker.number.int({ min: 1, max: 99999 }).toString().padStart(5, '0'),
      name: faker.person.fullName(),
      gender: faker.person.sex(),
      composite_unique_1: faker.person.fullName(),
      composite_unique_2: faker.person.fullName(),
      optional_composite_unique_1: compositeDuplicate1,
      optional_composite_unique_2: compositeDuplicate2,
    };

    const response = await request(app)
      .post('/v1/master/examples')
      .set('Authorization', `Bearer ${authorizedUser.accessToken}`)
      .set('Idempotency-Key', faker.string.uuid())
      .send(data);

    // expect http response
    expect(response.statusCode).toEqual(422);

    // expect response json
    expect(response.body.code).toStrictEqual(422);
    expect(response.body.message).toStrictEqual(ERROR_MESSAGES.VALIDATION_FAILED);
    expect(response.body.errors).toStrictEqual({
      'optional_composite_unique_1': ['The combination of optional_composite_unique_1, optional_composite_unique_2 field must be unique.'],
      'optional_composite_unique_2': ['The combination of optional_composite_unique_1, optional_composite_unique_2 field must be unique.'],
    });
  });

  it('F.4.5. fails with a custom error field for unique database validation', async () => {
    const compositeDuplicate1 = faker.person.fullName();
    const compositeDuplicate2 = faker.person.fullName();

    const exampleFactory = new ExampleFactory(mongoTestService.database);
    exampleFactory.state({ xxx_composite_unique_1: compositeDuplicate1, xxx_composite_unique_2: compositeDuplicate2 });
    await exampleFactory.create();

    const data: IExample = {
      code: 'EXAMPLE/' + faker.number.int({ min: 1, max: 99999 }).toString().padStart(5, '0'),
      name: faker.person.fullName(),
      gender: faker.person.sex(),
      composite_unique_1: faker.person.fullName(),
      composite_unique_2: faker.person.fullName(),
      xxx_composite_unique_1: compositeDuplicate1,
      xxx_composite_unique_2: compositeDuplicate2,
    };

    const response = await request(app)
      .post('/v1/master/examples')
      .set('Authorization', `Bearer ${authorizedUser.accessToken}`)
      .set('Idempotency-Key', faker.string.uuid())
      .send(data);

    // expect http response
    expect(response.statusCode).toEqual(422);

    // expect response json
    expect(response.body.code).toStrictEqual(422);
    expect(response.body.message).toStrictEqual(ERROR_MESSAGES.VALIDATION_FAILED);
    expect(response.body.errors).toStrictEqual({
      'composite_unique_1': ['The combination of composite_unique_1, composite_unique_2 field must be unique.'],
      'composite_unique_2': ['The combination of composite_unique_1, composite_unique_2 field must be unique.'],
    });
  });

  it('S.1. succeeds', async () => {
    const data = {
      code: 'EXAMPLE/' + faker.number.int({ min: 1, max: 99999 }).toString().padStart(5, '0'),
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
      .post('/v1/master/examples')
      .set('Authorization', `Bearer ${authorizedUser.accessToken}`)
      .set('Idempotency-Key', faker.string.uuid())
      .send(data);

    // expect http response
    expect(response.statusCode).toEqual(201);

    // expect response json
    expect(response.body.inserted_id).toBeDefined();

    // expect recorded data
    const exampleRecord = await mongoTestService.service
      .retrieveOne<IRetrieveOutput>(EXAMPLES_MODULE.COLLECTION, response.body.inserted_id, {
        findOneOptions: {},
        objectIdFields: EXAMPLES_MODULE.OBJECT_ID_FIELDS,
      });

    expect(exampleRecord?._id).toStrictEqual(response.body.inserted_id);
    expect(exampleRecord?.name).toStrictEqual(data.name);
    expect(exampleRecord?.composite_unique_1).toStrictEqual(data.composite_unique_1);
    expect(exampleRecord?.composite_unique_2).toStrictEqual(data.composite_unique_2);
    expect(exampleRecord?.age).toStrictEqual(data.age);
    expect(exampleRecord?.gender).toStrictEqual(data.gender);
    expect(exampleRecord?.optional_unique).toStrictEqual(data.optional_unique);
    expect(exampleRecord?.optional_composite_unique_1).toStrictEqual(data.optional_composite_unique_1);
    expect(exampleRecord?.optional_composite_unique_2).toStrictEqual(data.optional_composite_unique_2);
    expect(isValidDate(exampleRecord?.created_at)).toBeTruthy();

    // expect recorded data - the counter value to be incremented
    const counterRecord = await mongoTestService.service.
      retrievePaginated<ICounterRetrieveOutput>(COUNTERS_MODULE.COLLECTION,
        [{ $match: { name: EXAMPLES_MODULE.COLLECTION } }],
        { objectIdFields: COUNTERS_MODULE.OBJECT_ID_FIELDS });

    expect(counterRecord.data[0].seq).toStrictEqual(1);
  });

  it('S.2. succeeds with only required fields', async () => {
    const data = {
      code: 'EXAMPLE/' + faker.number.int({ min: 1, max: 99999 }).toString().padStart(5, '0'),
      name: faker.person.fullName(),
      gender: faker.person.sex(),
      composite_unique_1: faker.person.fullName(),
      composite_unique_2: faker.person.fullName(),
    };

    const response = await request(app)
      .post('/v1/master/examples')
      .set('Authorization', `Bearer ${authorizedUser.accessToken}`)
      .set('Idempotency-Key', faker.string.uuid())
      .send(data);

    // expect http response
    expect(response.statusCode).toEqual(201);

    // expect response json
    expect(response.body.inserted_id).toBeDefined();

    // expect recorded data
    const exampleRecord = await mongoTestService.service
      .retrieveOne<IRetrieveOutput>(EXAMPLES_MODULE.COLLECTION, response.body.inserted_id, {
        findOneOptions: {},
        objectIdFields: EXAMPLES_MODULE.OBJECT_ID_FIELDS,
      });

    expect(exampleRecord?._id).toStrictEqual(response.body.inserted_id);
    expect(exampleRecord?.name).toStrictEqual(data.name);
    expect(exampleRecord?.gender).toStrictEqual(data.gender);
    expect(exampleRecord?.composite_unique_1).toStrictEqual(data.composite_unique_1);
    expect(exampleRecord?.composite_unique_2).toStrictEqual(data.composite_unique_2);
    expect(isValidDate(exampleRecord?.created_at)).toBeTruthy();

    // expect recorded data - the counter value to be incremented
    const counterRecord = await mongoTestService.service
      .retrievePaginated<ICounterRetrieveOutput>(COUNTERS_MODULE.COLLECTION,
        [{ $match: { name: EXAMPLES_MODULE.COLLECTION } }],
        { objectIdFields: COUNTERS_MODULE.OBJECT_ID_FIELDS },
      );
    expect(counterRecord.data[0].seq).toStrictEqual(1);
  });
});