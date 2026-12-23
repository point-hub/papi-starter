import type { ISchema } from '@point-hub/papi';

import { SETTINGS_MODULE } from './constants';

export const schema: ISchema[] = [
  {
    collection: SETTINGS_MODULE.COLLECTION,
    unique: [
      ['user_id'],
    ],
    uniqueIfExists: [],
    indexes: [],
    schema: {
      bsonType: 'object',
      required: [
        '_id',
        'values',
        'created_at',
        'updated_at',
      ],
      additionalProperties: false,
      properties: {
        _id: {
          bsonType: 'objectId',
          description: 'Unique settings identifier',
        },
        user_id: {
          bsonType: 'string',
          description: 'Owner of the settings. Omit for the global (app-wide) settings',
        },
        values: {
          bsonType: 'object',
          description: 'Setting values as key-value pairs, e.g. { theme: "dark" }',
        },
        created_at: {
          bsonType: 'date',
          description: 'Date the settings were created',
        },
        created_by_id: {
          bsonType: 'objectId',
          description: 'User who created the settings',
        },
        updated_at: {
          bsonType: 'date',
          description: 'Date the settings were last updated',
        },
        updated_by_id: {
          bsonType: 'objectId',
          description: 'User who last updated the settings',
        },
      },
    },
  },
];