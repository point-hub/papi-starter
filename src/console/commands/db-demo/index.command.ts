import { BaseCommand } from '@point-hub/papi';
import { Db, MongoClient } from 'mongodb';

import mongoConfig from '@/config/mongodb';
import { logger } from '@/modules/_shared/utils/logger.utils';

export default class DbSeedCommand extends BaseCommand {
  private mongoClient: MongoClient;
  private database: Db;

  constructor() {
    super({
      name: 'db:demo',
      description: 'Preload database with default records for demo purpose',
      summary: 'Preload database with default records for demo purpose',
      arguments: [],
      options: [],
    });

    this.mongoClient = new MongoClient(mongoConfig.uri);
    this.database = this.mongoClient.db(mongoConfig.name);
  }

  async handle(): Promise<void> {
    let session;
    try {
      await this.mongoClient.connect();
      session = this.mongoClient.startSession();
      session.startTransaction();
      // See demo example from /modules/_shared/seeds directory
      await this.seeds('demo', { session });
      await session?.commitTransaction();
    } catch (error) {
      logger.debug(error ? error.toString() : '', { data: error });
      await session?.abortTransaction();
      throw error;
    } finally {
      await session?.endSession();
      this.mongoClient.close();
    }
  }

  private async seeds(name: string, options: Record<string, unknown>): Promise<void> {
    const { seed } = await import(`@/modules/_shared/seeds/${name}.seed`);
    await seed(this.database, options);
  }
}
