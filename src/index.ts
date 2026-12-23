import { createApp } from './app';
import serverConfig from './config/server';
import { database, mongoClient } from './database/mongodb';
import { createServer } from './server';

/**
 * Create database connection. It will keep the connection open by default,
 * and use the same connection for all queries. If you need to close the connection,
 * call mongoClient.close() (which is asynchronous and returns a Promise)..
 */
await mongoClient.connect();

/**
 * Create HTTP Server for API
 */
const app = await createApp({ mongoClient, database });
createServer(app, serverConfig);
