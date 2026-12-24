
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'bun:test';
import { type Db, MongoClient } from 'mongodb';

import mongoConfig from '@/config/mongodb';

import { COUNTERS_MODULE } from '../constants';
import { CodeGeneratorService } from './code-generator.service';

describe('CodeGeneratorService', () => {
  let mongoClient: MongoClient;
  let database: Db;

  const databaseName = `test_${crypto.randomUUID().replaceAll('-', '').slice(0, 32)}`;

  beforeAll(async () => {
    mongoClient = new MongoClient(mongoConfig.uri);

    await mongoClient.connect();

    database = mongoClient.db(databaseName);
  });

  afterAll(async () => {
    await database.dropDatabase();
    await mongoClient.close();
  });

  beforeEach(async () => {
    await database.collection(COUNTERS_MODULE.COLLECTION).deleteMany({});
  });

  describe('increment', () => {
    it('increments counter by one by default', async () => {
      await database.collection(COUNTERS_MODULE.COLLECTION).insertOne({
        name: 'invoice',
        seq: 0,
      });

      const service = new CodeGeneratorService(database);

      await service.increment('invoice');

      const counter = await database.collection(COUNTERS_MODULE.COLLECTION).findOne({
        name: 'invoice',
      });

      expect(counter?.['seq']).toBe(1);
    });

    it('increments counter by the specified amount', async () => {
      await database.collection(COUNTERS_MODULE.COLLECTION).insertOne({
        name: 'invoice',
        seq: 5,
      });

      const service = new CodeGeneratorService(database);

      await service.increment('invoice', 3);

      const counter = await database.collection(COUNTERS_MODULE.COLLECTION).findOne({
        name: 'invoice',
      });

      expect(counter?.['seq']).toBe(8);
    });

    it('does not modify other counters', async () => {
      await database.collection(COUNTERS_MODULE.COLLECTION).insertMany([
        { name: 'invoice', seq: 5 },
        { name: 'receipt', seq: 10 },
      ]);

      const service = new CodeGeneratorService(database);

      await service.increment('invoice');

      const counter = await database.collection(COUNTERS_MODULE.COLLECTION).findOne({
        name: 'receipt',
      });

      expect(counter?.['seq']).toBe(10);
    });
  });

  describe('generate', () => {
    const service = new CodeGeneratorService(database);

    it('generates code using all supported placeholders', () => {
      const response = service.generate({
        name: 'invoice',
        template: 'INV-<seq>/<mm>/<yyyy>',
        seq: 9,
        seq_pad: 4,
        date: new Date('2026-02-15T12:00:00.000Z'),
      });

      expect(response).toBe('INV-0010/2/2026');
    });

    it('replaces multiple occurrences of the same placeholder', () => {
      const response = service.generate({
        name: 'invoice',
        template: '<seq>-<seq>-<yyyy>-<yyyy>',
        seq: 9,
        seq_pad: 4,
        date: new Date('2026-02-15T12:00:00.000Z'),
      });

      expect(response).toBe('0010-0010-2026-2026');
    });

    it('returns the original template when no placeholders exist', () => {
      const response = service.generate({
        name: 'invoice',
        template: 'INVOICE',
        seq: 9,
        seq_pad: 4,
        date: new Date('2026-02-15T12:00:00.000Z'),
      });

      expect(response).toBe('INVOICE');
    });
  });
});
