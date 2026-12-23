export const SETTINGS_MODULE = {
  NAME: 'settings',
  COLLECTION: 'settings',
  OBJECT_ID_FIELDS: [
    '_id',
    'created_by_id',
    'updated_by_id',
  ],
} as const;
