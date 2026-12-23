import type { IBaseRouterInput } from '@point-hub/papi';
import { Router } from 'express';

import { makeController, makeMiddleware } from '@/express';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { idempotencyMiddleware } from '@/middlewares/idempotency.middleware';
import type { IRoute } from '@/router';

import * as controller from './controllers/index';

/**
 * Create the router.
 *
 * Registers CRUD API routes with their
 * corresponding middleware and controllers.
 *
 * @param mongoClient - MongoDB client instance.
 * @param database - MongoDB database instance.
 * @returns Configured Express router.
 */
const makeRouter = async ({ mongoClient, database }: IBaseRouterInput) => {
  const router = Router();

  /**
   * Route definitions for record management.
   */
  const routes: IRoute[] = [
    { method: 'post', path: '/', middlewares: [authMiddleware, idempotencyMiddleware], controller: controller.createController },
    { method: 'get', path: '/', middlewares: [authMiddleware], controller: controller.retrieveManyController },
    { method: 'get', path: '/:id', middlewares: [authMiddleware], controller: controller.retrieveController },
    { method: 'patch', path: '/:id', middlewares: [authMiddleware, idempotencyMiddleware], controller: controller.updateController },
    { method: 'post', path: '/:id/archive', middlewares: [authMiddleware, idempotencyMiddleware], controller: controller.archiveController },
    { method: 'post', path: '/:id/restore', middlewares: [authMiddleware, idempotencyMiddleware], controller: controller.restoreController },
    { method: 'delete', path: '/:id', middlewares: [authMiddleware, idempotencyMiddleware], controller: controller.deleteController },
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