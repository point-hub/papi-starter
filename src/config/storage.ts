/**
 * Defines the configuration required to connect to the storage service.
 */
export interface IStorageConfig {
  /** Storage service endpoint URL. */
  endpoint: string;
}

/**
 * Storage service endpoint loaded from the STORAGE_ENDPOINT environment variable.
 *
 * Defaults to an empty string if the environment variable is not defined.
 */
export const endpoint = process.env['STORAGE_ENDPOINT'] ?? '';

/**
 * Storage service configuration.
 */
const storageConfig: IStorageConfig = {
  endpoint,
};

/**
 * Default storage service configuration.
 */
export default storageConfig;