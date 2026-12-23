import { MongoClient, type MongoClientOptions } from 'mongodb';

import mongoConfig from '../config/mongodb';

const options: MongoClientOptions = {
  writeConcern: { w: 'majority' },
  readConcern: { level: 'majority' },
  ignoreUndefined: true,
};

export const mongoClient = new MongoClient(mongoConfig.uri, options);
export const database = mongoClient.db(mongoConfig.name);