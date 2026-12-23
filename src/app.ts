import { errorHandlerMiddleware, type IBaseRouterInput, invalidPathMiddleware } from '@point-hub/papi';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';

import cookieConfig from '@/config/cookie';
import corsConfig from '@/config/cors';

import { requestIdMiddleware } from './middlewares/request-id.middleware';
import { logger } from './modules/_shared/utils/logger.utils';
import router from './router';

export const createApp = async (appInput: IBaseRouterInput) => {
  const app = express();

  /**
   * Get Client IP
   *
   * 1. Edit nginx header like this "proxy_set_header X-Forwarded-For $remote_addr;"
   * 2. Enable trust proxy on express app "app.set('trust proxy', true)"
   * 3. Use "req.ip" to get Client IP
   *
   * Enable if you're behind a reverse proxy (Heroku, Bluemix, AWS ELB, Nginx, etc)
   * see https://expressjs.com/en/guide/behind-proxies.html
   */
  app.set('trust proxy', true);
  // Gzip compressing can greatly decrease the size of the response body
  app.use(compression());
  // Parse json request body
  app.use(express.json());
  // Parse urlencoded request body
  app.use(express.urlencoded({ extended: true }));
  // Set security HTTP headers
  app.use(helmet());
  app.use(
    helmet.contentSecurityPolicy({
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://assets.pointhub.net'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://assets.pointhub.net'],
        imgSrc: ["'self'", 'https://assets.pointhub.net'],
      },
    }),
  );
  // Parse cookie
  app.use(cookieParser(cookieConfig.secret));
  // Cors
  app.use(
    cors({
      origin: corsConfig.origin.split(','),
      credentials: corsConfig.credentials,
    }),
  );

  /**
   * Static Assets
   *
   * All files must be placed in the src/assets folder, to be publicly accessible in the /assets path.
   */
  app.use('/assets', express.static('src/assets'));

  /**
   * Request ID
   *
   * Assign a unique request ID to every incoming request.
   * Reuse the client-provided ID from the `Request-Id` header when valid;
   * otherwise, generate a new random ID.
   *
   * Must be registered before API routes so the request ID is available
   * throughout the request lifecycle, including error handling and logging.
   */
  app.use(requestIdMiddleware);

  /**
   * API Routes
   *
   * Here is where you can register API routes for your application.
   */
  app.use('/', await router(appInput));

  app.use(invalidPathMiddleware);

  // Unhandled Error
  app.use((err: unknown, req: Request, _res: Response, next: NextFunction) => {
    logger.debug(err ? err.toString() : '[ERROR] Unknown Error', { module: '500', request_id: req['requestId'], data: err });
    next(err);
  });

  app.use(errorHandlerMiddleware);

  return app;
};
