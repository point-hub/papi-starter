
import { randomBytes } from 'node:crypto';

import { type NextFunction, type Request, type Response } from 'express';

const generateRequestId = (): string => randomBytes(3).toString('hex');

export const requestIdMiddleware = (req: Request, _res: Response, next: NextFunction): void => {
  const requestId = req.headers['request-id'];

  req['requestId'] =
    typeof requestId === 'string' && /^[a-zA-Z0-9]{1,6}$/.test(requestId)
      ? requestId
      : generateRequestId();

  next();
};
