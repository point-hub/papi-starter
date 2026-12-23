import { faker } from '@faker-js/faker';
import { BaseFactory } from '@point-hub/papi';
import type { Db } from 'mongodb';

import { type IPermission } from './entities/entity';
import { CreateRepository } from './repositories/create.repository';
import { CreateManyRepository } from './repositories/create-many.repository';

export default class PermissionFactory extends BaseFactory<IPermission> {
  constructor(public database: Db, public options?: Record<string, unknown>) {
    super();
  }

  definition() {
    return {
      name: faker.word.verb(),
      created_at: new Date(),
    } as IPermission;
  }

  async create() {
    const createRepository = new CreateRepository(this.database, this.options);
    return await createRepository.handle(this.makeOne());
  }

  async createMany(count: number) {
    const createManyRepository = new CreateManyRepository(this.database, this.options);
    return await createManyRepository.handle(this.makeMany(count));
  }
}
