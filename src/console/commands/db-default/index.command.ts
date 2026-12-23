import { BaseCommand } from '@point-hub/papi';
import { Db, MongoClient } from 'mongodb';

import mongoConfig from '@/config/mongodb';
import { COLLECTIONS } from '@/database/collections';
import { logger } from '@/modules/_shared/utils/logger.utils';

export default class DbSeedCommand extends BaseCommand {
  private mongoClient: MongoClient;
  private database: Db;

  constructor() {
    super({
      name: 'db:default',
      description: 'Populate database with default entries',
      summary: 'Populate database with default entries',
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
      // Reset database
      await this.reset({ session });
      // Seed required default data
      await this.seeds('default', { session });
      await session?.commitTransaction();
    } catch (error: unknown) {
      logger.debug(error ? error.toString() : '', { data: error });
      await session?.abortTransaction();
      throw error;
    } finally {
      await session?.endSession();
      this.mongoClient.close();
    }
  }

  private async reset(options: Record<string, unknown>) {
    await this.resetCollection(COLLECTIONS.COUNTERS, options);
    await this.resetCollection(COLLECTIONS.AUDIT_LOGS, options);
    await this.resetCollection(COLLECTIONS.PERMISSIONS, options);
    await this.resetCollection(COLLECTIONS.ROLES, options);
    await this.resetCollection(COLLECTIONS.USERS, options);
    await this.resetCollection(COLLECTIONS.SETTINGS, options);
    await this.resetCollection(COLLECTIONS.EXAMPLES, options);
  }

  private async resetCollection(name: string, options: Record<string, unknown>) {
    console.info(`[truncate] ${name}`);
    await this.database.collection(name).deleteMany({}, options);
  }

  private async seeds(name: string, options: Record<string, unknown>): Promise<void> {
    const { seed } = await import(`@/modules/_shared/seeds/${name}.seed`);
    await seed(this.database, options);
  }
}
