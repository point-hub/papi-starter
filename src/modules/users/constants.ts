import { AUDIT_LOGS_MODULE } from '@/modules/audit-logs/constants';

export const USERS_MODULE = {
  NAME: 'users',
  COLLECTION: 'users',
  OBJECT_ID_FIELDS: [
    '_id',
    'created_by_id',
    'updated_by_id',
    'role_id',
  ],
  REDACT_FIELDS: [
    'password',
    'email_verifications.code',
    'request_password.code',
  ],
  ACTION: {
    ...AUDIT_LOGS_MODULE.ACTION,
    SEND_EMAIL_VERIFICATION: 'send-email-verification',
    VERIFY_EMAIL: 'verify-email',
    UPDATE_USERNAME: 'update-username',
    UPDATE_EMAIL: 'update-email',
    UPDATE_PASSWORD: 'update-password',
    FORGOT_PASSWORD: 'forgot-password',
    RESET_PASSWORD: 'reset-password',
    SIGNUP: 'signup',
  },
} as const;