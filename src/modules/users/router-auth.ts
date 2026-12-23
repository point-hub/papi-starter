import type { IBaseRouterInput } from '@point-hub/papi';
import { Router } from 'express';

import { makeController, makeMiddleware } from '@/express';
import { idempotencyMiddleware } from '@/middlewares/idempotency.middleware';
import { refreshMiddleware } from '@/middlewares/refresh.middleware';
import type { IRoute } from '@/router';

import * as controller from './controllers/index';

/**
 * Create the authentication router.
 *
 * Registers authentication-related API routes, including account access,
 * token management, identity verification, and password recovery.
 *
 * Authentication middleware is applied to protected routes, while
 * refresh middleware validates refresh-token requests.
 *
 * @param mongoClient - MongoDB client instance.
 * @param database - MongoDB database instance.
 * @returns Configured Express router.
 */
const makeRouter = async ({ mongoClient, database }: IBaseRouterInput) => {
  const router = Router();

  /**
   * Route definitions for authentication and account access.
   */
  const routes: IRoute[] = [
    { method: 'post', path: '/signup', controller: controller.signupController },
    { method: 'post', path: '/signin', controller: controller.signinController },
    { method: 'post', path: '/refresh', middlewares: [refreshMiddleware], controller: controller.refreshController },
    { method: 'post', path: '/signout', controller: controller.signoutController },
    { method: 'post', path: '/verify-email', controller: controller.verifyEmailController },
    { method: 'post', path: '/verify-token', controller: controller.verifyTokenController },
    { method: 'post', path: '/request-password', middlewares: [idempotencyMiddleware], controller: controller.requestPasswordController },
    { method: 'post', path: '/reset-password', middlewares: [idempotencyMiddleware], controller: controller.resetPasswordController },
    { method: 'post', path: '/is-email-exists', controller: controller.isEmailExistsController },
    { method: 'post', path: '/send-email-verification', controller: controller.sendEmailVerificationController },
    { method: 'post', path: '/request-email-verification', controller: controller.requestEmailVerificationController },
  ];

  /**
   * Register routes with their configured middleware and controllers.
   */
  routes.forEach(({ method, path, controller, middlewares }) => {
    const middlewareFns = middlewares?.map((middleware) => makeMiddleware({ middleware, mongoClient, database })) ?? [];

    router[method](path, ...middlewareFns, makeController({ controller, mongoClient, database }));
  });

  return router;
};

export default makeRouter;