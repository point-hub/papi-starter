import { type IMiddleware, type IMiddlewareInput, MongoQueryBuilder } from '@point-hub/papi';

import { COOKIE_NAMES } from '@/modules/_shared/constants/cookie.constants';
import { USERS_MODULE } from '@/modules/users/constants';
import { RetrieveRepository } from '@/modules/users/repositories/retrieve.repository';
import { TokenService } from '@/modules/users/services/token.service';

/**
 * Middleware: Authenticate the current user using a refresh token.
 *
 * Supports Bearer token and refresh cookie-based authentication.
 * Sets `req.authUser` to `null` when authentication fails.
 *
 * Unauthenticated requests are allowed to continue; route-level
 * authorization should be handled separately.
 */
export const refreshMiddleware: IMiddleware = async (middlewareInput: IMiddlewareInput) => {
  // Extract the refresh token.
  const bearer = middlewareInput.req['headers']['authorization'];
  const signedCookie = middlewareInput.req['cookies'][COOKIE_NAMES.REFRESH_TOKEN];

  const token = bearer && bearer.startsWith('Bearer ') ? bearer.split(' ')[1] : signedCookie;
  if (!token) {
    middlewareInput.req['authUser'] = null;
    return;
  }

  // Verify the refresh token.
  const decoded = TokenService.verifyToken(token);
  if (!decoded) {
    middlewareInput.req['authUser'] = null;
    return;
  }

  // Retrieve the user associated with the refresh token.
  const retrieveRepository = new RetrieveRepository(middlewareInput.database);
  const user = await retrieveRepository.handle((decoded as { sub: string }).sub);
  if (!user) {
    middlewareInput.req['authUser'] = null;
    return;
  }

  // Attach the authenticated user to the request.
  middlewareInput.req['authUser'] = MongoQueryBuilder.fromObjectIds({
    _id: user._id,
    email: user.email,
    username: user.username,
    name: user.name,
    role: user.role,
  }, USERS_MODULE.OBJECT_ID_FIELDS);
};