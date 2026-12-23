import type { IBaseRouterInput } from '@point-hub/papi';
import { Router } from 'express';

import { makeController } from '@/express';

import { healthController } from './controllers/index';

/**
 * Create the health check router.
 *
 * Registers the health check endpoint and attaches its controller.
 *
 * @param routerInput - Dependencies required to configure the router.
 * @returns Configured Express router.
 */
const makeRouter = async (routerInput: IBaseRouterInput): Promise<Router> => {
  const router = Router();

  /**
   * Health check endpoint.
   *
   * GET /
   */
  router.get(
    '/',
    makeController({
      controller: healthController,
      mongoClient: routerInput.mongoClient,
      database: routerInput.database,
    }),
  );

  return router;
};

export default makeRouter;