import type { IBaseRouterInput } from '@point-hub/papi';
import { Router } from 'express';

import { makeController, makeMiddleware } from '@/express';
import { authMiddleware } from '@/middlewares/auth.middleware';
import type { IRoute } from '@/router';

import * as controller from './controllers/index';

/**
 * Creates the router for the current module.
 *
 * Registers module routes, their middlewares, and controllers.
 *
 * @param input - Dependencies required to initialize the router.
 * @param input.mongoClient - MongoDB client instance.
 * @param input.database - MongoDB database instance.
 * @returns Configured Express router.
 */
const makeRouter = async ({ mongoClient, database }: IBaseRouterInput) => {
  const router = Router();

  /**
   * Defines the routes available in the current module.
   *
   * All routes require authentication.
   */
  const routes: IRoute[] = [
    { method: 'get', path: '/', middlewares: [authMiddleware], controller: controller.retrieveManyController },
    { method: 'get', path: '/:id/fields-summary', middlewares: [authMiddleware], controller: controller.fieldsSummaryController },
    { method: 'get', path: '/:id/field-histories', middlewares: [authMiddleware], controller: controller.fieldHistoriesController },
    { method: 'get', path: '/:id', middlewares: [authMiddleware], controller: controller.retrieveController },
  ];

  /**
   * Registers each route with its middleware and controller.
   *
   * Middleware and controller dependencies are injected using
   * the MongoDB client and database instances.
   */
  routes.forEach(({ method, path, controller, middlewares }) => {
    const middlewareFns = middlewares?.map((middleware) => makeMiddleware({ middleware, mongoClient, database })) ?? [];

    router[method](path, ...middlewareFns, makeController({ controller, mongoClient, database }));
  });

  return router;
};

export default makeRouter;