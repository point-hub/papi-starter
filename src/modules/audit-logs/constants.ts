export const AUDIT_LOGS_MODULE = {
  NAME: 'audit_logs',
  COLLECTION: 'audit_logs',
  OBJECT_ID_FIELDS: ['_id', 'actor_id', 'entity_id'],
  REDACT_FIELDS: [],
  ACTOR_TYPE: {
    USER: 'user',
    ANONYMOUS: 'anonymous',
    SYSTEM: 'system',
  },
  ACTION: {
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete',
    ARCHIVE: 'archive',
    RESTORE: 'restore',
    APPROVE_CREATE: 'approve-create',
    REJECT_CREATE: 'reject-create',
    APPROVE_UPDATE: 'approve-update',
    REJECT_UPDATE: 'reject-update',
    APPROVE_DELETE: 'approve-delete',
    REJECT_DELETE: 'reject-delete',
  },
} as const;