import { AUDIT_LOGS_MODULE } from '@/modules/audit-logs/constants';

export const PERMISSIONS_MODULE = {
  NAME: 'permissions',
  COLLECTION: 'permissions',
  OBJECT_ID_FIELDS: ['_id'],
  REDACT_FIELDS: [],
  ACTION: {
    ...AUDIT_LOGS_MODULE.ACTION,
  },
} as const;
