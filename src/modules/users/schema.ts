/**
 * MongoDB Schema
 *
 * - https://www.mongodb.com/docs/current/core/schema-validation/update-schema-validation/
 * - https://www.mongodb.com/docs/drivers/node/current/fundamentals/indexes/
 * - https://www.mongodb.com/developer/products/mongodb/mongodb-schema-design-best-practices/
 */

import type { ISchema } from '@point-hub/papi';

import { USERS_MODULE } from './constants';

export const schema: ISchema[] = [
  {
    collection: USERS_MODULE.COLLECTION,
    unique: [['email'], ['username']],
    uniqueIfExists: [],
    indexes: [],
    schema: {
      bsonType: 'object',
      required: ['email', 'username'],
      additionalProperties: false,
      properties: {
        _id: {
          bsonType: 'objectId',
          description: 'Unique identifier for the document.',
        },
        role_id: {
          bsonType: 'objectId',
          description: 'Reference to the role associated with this document.',
        },
        name: {
          bsonType: 'string',
          description: 'The full name of the user.',
        },
        username: {
          bsonType: 'string',
          description: 'The unique username chosen by the user.',
        },
        email: {
          bsonType: 'string',
          description: 'The email address of the user.',
        },
        is_verified: {
          bsonType: 'bool',
          description: 'Whether the email has been verified.',
        },
        avatar_url: {
          bsonType: 'string',
          description: "URL of the user's avatar image.",
        },
        password: {
          bsonType: 'string',
          description: 'The hashed password of the user.',
        },
        notes: {
          bsonType: 'string',
          description: 'The notes of the user.',
        },
        email_verifications: {
          bsonType: 'array',
          description: 'History of all email verifications, including every email address the user has used.',
          items: {
            bsonType: 'object',
            required: ['email', 'requested_at'],
            additionalProperties: false,
            properties: {
              email: {
                bsonType: 'string',
                description: 'The email address being verified.',
              },
              code: {
                bsonType: 'string',
                description: 'The verification code used to confirm the email.',
              },
              url: {
                bsonType: 'string',
                description: 'Verification URL sent to the user.',
              },
              requested_at: {
                bsonType: 'date',
                description: 'When the verification was requested.',
              },
              is_verified: {
                bsonType: 'bool',
                description: 'Whether the email has been verified.',
              },
              verified_at: {
                bsonType: 'date',
                description: 'When the email was verified.',
              },
            },
          },
        },
        request_password: {
          bsonType: 'object',
          additionalProperties: false,
          properties: {
            requested_at: {
              bsonType: 'date',
              description: 'When the password reset was requested.',
            },
            code: {
              bsonType: 'string',
              description: 'Password reset verification code.',
            },
            url: {
              bsonType: 'string',
              description: 'Password reset URL sent to the user.',
            },
          },
        },
        is_archived: {
          bsonType: 'bool',
          description: 'Indicates whether the record is archived.',
        },
        last_seen: {
          bsonType: 'date',
          description: 'The timestamp when the user was last active.',
        },
        created_by_id: {
          bsonType: 'objectId',
          description: 'The ID of the user who created this record.',
        },
        updated_by_id: {
          bsonType: 'objectId',
          description: 'The ID of the user who last updated this record.',
        },
        created_at: {
          bsonType: 'date',
          description: 'Timestamp indicating when the user account was created.',
        },
        updated_at: {
          bsonType: 'date',
          description: 'Timestamp indicating when the user account was last updated.',
        },
      },
    },
  },
];