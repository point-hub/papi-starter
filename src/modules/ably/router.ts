import type { IBaseRouterInput } from '@point-hub/papi';
import { Router } from 'express';

import { makeController, makeMiddleware } from '@/express';
import { authMiddleware } from '@/middlewares/auth.middleware';
import type { IRoute } from '@/router';

import * as controller from './controllers/index';

/**
 * Creates the authentication router.
 *
 * @param mongoClient - MongoDB client instance.
 * @param database - MongoDB database instance.
 * @returns Configured Express router.
 */
const makeRouter = async ({ mongoClient, database }: IBaseRouterInput) => {
  const router = Router();

  const routes: IRoute[] = [
    {
      method: 'post',
      path: '/token',
      middlewares: [authMiddleware],
      controller: controller.tokenController,
    },
  ];

  routes.forEach(({ method, path, controller, middlewares }) => {
    const middlewareFns = middlewares?.map((middleware) =>
      makeMiddleware({ middleware, mongoClient, database }),
    ) ?? [];

    router[method](
      path,
      ...middlewareFns,
      makeController({ controller, mongoClient, database }),
    );
  });

  return router;
};

export default makeRouter;