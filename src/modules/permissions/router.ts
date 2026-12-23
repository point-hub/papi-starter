import type { IBaseRouterInput } from '@point-hub/papi';
import { Router } from 'express';

import { makeController, makeMiddleware } from '@/express';
import { authMiddleware } from '@/middlewares/auth.middleware';
import type { IRoute } from '@/router';

import * as controller from './controllers/index';
/**
 * Create the router for retrieving counter records.
 *
 * Registers counter-related API routes and attaches their
 * corresponding middleware and controllers.
 *
 * @param mongoClient - MongoDB client instance.
 * @param database - MongoDB database instance.
 * @returns Configured Express router.
 */
const makeRouter = async ({ mongoClient, database }: IBaseRouterInput) => {
  const router = Router();

  /**
   * Counter retrieval route definitions.
   */
  const routes: IRoute[] = [
    { method: 'get', path: '/', middlewares: [authMiddleware], controller: controller.retrieveManyController },
  ];

  /**
   * Register routes with their middleware and controllers.
   */
  routes.forEach(({ method, path, controller, middlewares }) => {
    const middlewareFns = middlewares?.map((middleware) => makeMiddleware({ middleware, mongoClient, database })) ?? [];

    router[method](path, ...middlewareFns, makeController({ controller, mongoClient, database }));
  });

  return router;
};

export default makeRouter;