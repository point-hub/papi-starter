import { AUDIT_LOGS_MODULE } from '@/modules/audit-logs/constants';

export const IDEMPOTENCY_MODULE = {
  NAME: 'idempotencies',
  COLLECTION: 'idempotencies',
  TTL_MS: 24 * 60 * 60 * 1000,
  OBJECT_ID_FIELDS: [],
  ACTION: {
    ...AUDIT_LOGS_MODULE.ACTION,
  },
} as const;