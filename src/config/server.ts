import type { IServerConfig } from '@point-hub/papi';

/** Server port loaded from the `PORT` environment variable. Defaults to `3000`. */
export const port = Number(process.env['PORT'] || 3000);

/** Server host loaded from the `HOST` environment variable. */
export const host = `${process.env['HOST']}`;

/** Default server configuration. */
const serverConfig: IServerConfig = {
  port,
  host,
};

export default serverConfig;