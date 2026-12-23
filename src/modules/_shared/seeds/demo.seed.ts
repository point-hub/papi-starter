
import type { Db } from 'mongodb';

import ExampleFactory from '@/modules/master/examples/factory';
import UserFactory from '@/modules/users/factory';

export const seed = async (database: Db, options: Record<string, unknown>) => {
  console.info('[seed:demo]');

  const userFactory = new UserFactory(database, options);

  const users = [
    await userFactory.create(),
    await userFactory.create(),
    await userFactory.create(),
  ];

  const count = 100;

  const exampleFactory = new ExampleFactory(database, options);

  exampleFactory.sequence(
    Array.from({ length: count }, (_, index) => ({
      code: `EXAMPLE/${String(index + 1).padStart(4, '0')}`,
      created_by_id: users[index % users.length]!.inserted_id,
    })),
  );

  await exampleFactory.createMany(count);
};
