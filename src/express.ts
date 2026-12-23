import 'express';

import type { IMakeControllerInput, IMakeMiddlewareInput } from '@point-hub/papi';
import type { IAppMiddleware } from '@point-hub/papi/lib/src/interfaces/types';
import type { NextFunction, Request, RequestHandler, Response } from 'express';

import type { IIdempotencyRef } from './modules/idempotency/services/idempotency.service';
import type { IAuthUser } from './modules/users/entities/entity';

declare module 'express-serve-static-core' {
  interface Request {
    authUser: IAuthUser | null
    idempotency?: {
      ref: IIdempotencyRef
      requestHash: string
    }
    requestId: string
  }
}

export const makeController = (makeControllerInput: IMakeControllerInput) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      await makeControllerInput.controller({
        req,
        res,
        next,
        mongoClient: makeControllerInput.mongoClient,
        database: makeControllerInput.database,
      });
    } catch (error) {
      next(error);
    }
  };
};

export const makeMiddleware = (makeMiddlewareInput: IMakeMiddlewareInput) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { middleware, mongoClient, database } = makeMiddlewareInput;

      if (middleware.length >= 2) {
        await (middleware as RequestHandler)(req, res, next);
        return;
      }

      await (middleware as IAppMiddleware)({
        req,
        res,
        next,
        mongoClient,
        database,
      });

      next();
    } catch (error) {
      next(error);
    }
  };
};
