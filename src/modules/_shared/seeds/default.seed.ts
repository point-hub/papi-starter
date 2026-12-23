import type { Db } from 'mongodb';

import CounterFactory from '@/modules/counters/factory';
import PermissionFactory from '@/modules/permissions/factory';
import RoleFactory from '@/modules/roles/factory';
import SettingFactory from '@/modules/settings/factory';
import UserFactory from '@/modules/users/factory';
import { EmailVerificationService } from '@/modules/users/services/email-verification.service';
import { PasswordService } from '@/modules/users/services/password.service';

import { getCounters } from '../data/counters';
import { getPermissions } from '../data/permissions';
import { getSettings } from '../data/settings';

export const seed = async (database: Db, options: Record<string, unknown>) => {
  console.info('[seed] counters');
  const counterFactory = new CounterFactory(database, options);
  const counters = getCounters();
  for (const counter of counters) {
    counterFactory.state(counter);
    await counterFactory.create();
  }

  console.info('[seed] permissions');
  const permissionFactory = new PermissionFactory(database, options);
  const permissions = getPermissions();
  for (const name of permissions) {
    permissionFactory.state({ name });
    await permissionFactory.create();
  }

  console.info('[seed] roles');
  const roleFactory = new RoleFactory(database, options);
  roleFactory.state({
    name: 'admin',
    notes: '',
    permissions,
  });
  const responseCreateRole = await roleFactory.create();

  console.info('[seed] users');
  const username = 'admin';
  const password = 'Admin123!';
  const userFactory = new UserFactory(database, options);
  const linkEmailVerification = EmailVerificationService.generate();
  userFactory.state({
    name: username,
    username: username,
    email: 'admin@example.com',
    password: await PasswordService.hash(password),
    email_verifications: [
      {
        code: linkEmailVerification.code,
        url: linkEmailVerification.url,
        email: 'admin@example.com',
        is_verified: true,
        requested_at: new Date(),
        verified_at: new Date(),
      },
    ],
    role_id: responseCreateRole.inserted_id,
    created_at: new Date(),
  });

  const responseCreateUser = await userFactory.create();

  console.info('-----------------------------------------------');
  console.info(`u: ${username}`);
  console.info(`p: ${password}`);
  console.info('please change your password immediately');
  console.info('-----------------------------------------------');

  console.info('[seed] settings');
  const settingFactory = new SettingFactory(database, options);
  const settings = getSettings();
  for (const setting of settings) {
    settingFactory.state({
      user_id: responseCreateUser.inserted_id,
      created_by_id: responseCreateUser.inserted_id,
      updated_by_id: responseCreateUser.inserted_id,
      values: setting,
    });
    await settingFactory.create();
  }
};
