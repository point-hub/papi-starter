import type { IController, IControllerInput } from '@point-hub/papi';

import { version } from '@/../package.json';

import { formatUptime } from '../utils/format-uptime';

/**
 * Handles the application health check endpoint.
 *
 * Returns the application version, health status, current timestamp,
 * and process uptime in seconds and human-readable format.
 *
 * @param controllerInput - Controller dependencies, including the request and response objects.
 * @returns A promise that resolves after sending the health check response.
 */
export const healthController: IController = async (controllerInput: IControllerInput) => {
  const rawUptimeSeconds = process.uptime();

  controllerInput.res.status(200);
  controllerInput.res.json({
    version: version,
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: rawUptimeSeconds,
    uptime_formatted: formatUptime(rawUptimeSeconds),
  });
};