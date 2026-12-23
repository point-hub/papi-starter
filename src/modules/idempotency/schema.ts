/**
 * MongoDB Schema
 *
 * https://www.mongodb.com/docs/current/core/schema-validation/update-schema-validation/
 * https://www.mongodb.com/docs/drivers/node/current/fundamentals/indexes/
 */

import type { ISchema } from '@point-hub/papi';

import { IDEMPOTENCY_MODULE } from './constants';

export const schema: ISchema[] = [
  {
    collection: IDEMPOTENCY_MODULE.COLLECTION,
    unique: [[]],
    uniqueIfExists: [[]],
    indexes: [
      // deletes the document when expires_at is reached
      { spec: ['expires_at'], options: { expireAfterSeconds: 0 } },
    ],
    schema: {
      bsonType: 'object',
      required: ['_id', 'request_hash', 'created_at', 'expires_at'],
      additionalProperties: false,
      properties: {
        _id: {
          bsonType: 'string',
          description: 'Composite ID: userId:scope:key',
          minLength: 1,
          maxLength: 512,
        },
        request_hash: {
          bsonType: 'string',
          description: 'SHA-256 hex digest of the request body',
          pattern: '^[a-f0-9]{64}$',
        },
        created_at: {
          bsonType: 'date',
        },
        expires_at: {
          bsonType: 'date',
          description: 'Must be a date, otherwise the TTL index never deletes the document',
        },
        response: {
          bsonType: 'object',
          description: 'Original response, saved when the request completes',
          required: ['status'],
          properties: {
            status: {
              bsonType: 'int',
              minimum: 100,
              maximum: 599,
            },
            // body is intentionally unrestricted: it can be any JSON value
          },
        },
      },
    },
  },
];
