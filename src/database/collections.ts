import { AUDIT_LOGS_MODULE } from '@/modules/audit-logs/constants';
import { COUNTERS_MODULE } from '@/modules/counters/constants';
import { EXAMPLES_MODULE } from '@/modules/master/examples/constants';
import { PERMISSIONS_MODULE } from '@/modules/permissions/constants';
import { ROLES_MODULE } from '@/modules/roles/constants';
import { SETTINGS_MODULE } from '@/modules/settings/constants';
import { USERS_MODULE } from '@/modules/users/constants';

/**
 * Registry of all MongoDB collection names.
 */
export const COLLECTIONS = {
  USERS: USERS_MODULE.COLLECTION,
  ROLES: ROLES_MODULE.COLLECTION,
  PERMISSIONS: PERMISSIONS_MODULE.COLLECTION,
  EXAMPLES: EXAMPLES_MODULE.COLLECTION,
  COUNTERS: COUNTERS_MODULE.COLLECTION,
  SETTINGS: SETTINGS_MODULE.COLLECTION,
  AUDIT_LOGS: AUDIT_LOGS_MODULE.COLLECTION,
} as const;