import type { IBaseRouterInput } from '@point-hub/papi';
import { Router } from 'express';

import { makeController, makeMiddleware } from '@/express';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { idempotencyMiddleware } from '@/middlewares/idempotency.middleware';
import type { IRoute } from '@/router';

import * as controller from './controllers/index';

/**
 * Create the user management router.
 *
 * Registers user-related API routes, including CRUD operations,
 * account management, and archive-related actions.
 *
 * All routes require authentication.
 *
 * @param mongoClient - MongoDB client instance.
 * @param database - MongoDB database instance.
 * @returns Configured Express router.
 */
const makeRouter = async ({ mongoClient, database }: IBaseRouterInput) => {
  const router = Router();

  /**
   * Route definitions for user management.
   */
  const routes: IRoute[] = [
    { method: 'post', path: '/', middlewares: [authMiddleware, idempotencyMiddleware], controller: controller.createController },
    { method: 'post', path: '/update-last-seen', middlewares: [authMiddleware], controller: controller.updateLastSeenController },
    { method: 'get', path: '/', middlewares: [authMiddleware], controller: controller.retrieveManyController },
    { method: 'get', path: '/me', middlewares: [authMiddleware], controller: controller.meController },
    { method: 'post', path: '/me/verify-password', middlewares: [authMiddleware], controller: controller.verifyPasswordController },
    { method: 'get', path: '/:id', middlewares: [authMiddleware], controller: controller.retrieveController },
    { method: 'patch', path: '/:id', middlewares: [authMiddleware, idempotencyMiddleware], controller: controller.updateController },
    { method: 'delete', path: '/:id', middlewares: [authMiddleware, idempotencyMiddleware], controller: controller.deleteController },
    { method: 'post', path: '/:id/archive', middlewares: [authMiddleware, idempotencyMiddleware], controller: controller.archiveController },
    { method: 'post', path: '/:id/restore', middlewares: [authMiddleware, idempotencyMiddleware], controller: controller.restoreController },
    { method: 'post', path: '/:id/update-email', middlewares: [authMiddleware, idempotencyMiddleware], controller: controller.updateEmailController },
    { method: 'post', path: '/:id/update-username', middlewares: [authMiddleware, idempotencyMiddleware], controller: controller.updateUsernameController },
    { method: 'post', path: '/:id/update-password', middlewares: [authMiddleware, idempotencyMiddleware], controller: controller.updatePasswordController },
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