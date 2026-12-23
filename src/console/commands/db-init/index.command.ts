import { fileSearch } from '@point-hub/express-utils';
import { BaseCommand, MongoQueryBuilder, MongoService } from '@point-hub/papi';
import { Db, MongoClient } from 'mongodb';

import mongoConfig from '@/config/mongodb';
import { logger } from '@/modules/_shared/utils/logger.utils';

export default class DbInitCommand extends BaseCommand {
  private mongoClient: MongoClient;
  private database: Db;
  private mongoService: MongoService;

  constructor() {
    super({
      name: 'db:init',
      description: 'Create database collections and schema validation',
      summary: 'Create database collections and schema validation',
      arguments: [],
      options: [],
    });

    this.mongoClient = new MongoClient(mongoConfig.uri);
    this.database = this.mongoClient.db(mongoConfig.name);
    this.mongoService = new MongoService(this.database);
  }

  async handle(): Promise<void> {
    try {
      await this.mongoClient.connect();
      const object = await fileSearch('schema.ts', './src/modules', { maxDeep: 2, regExp: true });
      for (const property in object) {
        const path = `../../../modules/${object[property].path.replace('\\', '/')}`;
        const { schema } = await import(path);
        for (const iterator of schema) {
          if (!(await this.mongoService.isExists(iterator.collection))) {
            console.info(`[schema] ${iterator.collection} - create collection`);
            await this.database.createCollection(iterator.collection, { collation: { locale: 'en', strength: 2 } });
          }

          console.info(`[schema] ${iterator.collection} - update schema`);
          await this.mongoService.updateSchema(iterator.collection, iterator.schema);

          for (const unique of iterator.unique) {
            if (unique.length) {
              console.info(`[schema] ${iterator.collection} - create unique attribute "${unique}"`);
              await this.mongoService.createUnique(iterator.collection, MongoQueryBuilder.createProjection(unique, -1));
            }
          }

          for (const unique of iterator.uniqueIfExists) {
            if (unique.length) {
              console.info(`[schema] ${iterator.collection} - create unique attribute "${unique}"`);
              await this.mongoService.createUniqueIfNotNull(
                iterator.collection,
                MongoQueryBuilder.createProjection(unique, -1),
              );
            }
          }

          for (const index of iterator.indexes) {
            console.info(`[schema] ${iterator.collection} - create index attribute "${index.spec}"`);
            await this.mongoService.createIndex(
              iterator.collection,
              MongoQueryBuilder.createProjection(index.spec, -1),
              index.options,
            );
          }
        }
      }
    } catch (error: unknown) {
      logger.debug(error ? error.toString() : '', { data: error });
      throw error;
    } finally {
      this.mongoClient.close();
    }
  }
}
