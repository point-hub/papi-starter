import { AUDIT_LOGS_MODULE } from '@/modules/audit-logs/constants';

export const ROLES_MODULE = {
  NAME: 'roles',
  COLLECTION: 'roles',
  OBJECT_ID_FIELDS: [
    '_id',
    'created_by_id',
    'updated_by_id',
  ],
  REDACT_FIELDS: [],
  ACTION: {
    ...AUDIT_LOGS_MODULE.ACTION,
  },
} as const;
