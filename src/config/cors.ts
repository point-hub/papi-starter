/**
 * Configuration options for Cross-Origin Resource Sharing (CORS).
 */
export interface ICorsConfig {
  /** Allowed origin for cross-origin requests. */
  origin: string;

  /** Whether cross-origin requests can include credentials. */
  credentials: boolean;
}

/** Allowed CORS origin loaded from the `CORS_ORIGIN` environment variable. */
export const origin = process.env['CORS_ORIGIN'] ?? '';

/** Whether CORS credentials are enabled through the `CORS_CREDENTIALS` environment variable. */
export const credentials: boolean = process.env['CORS_CREDENTIALS'] === 'true';

/** Default CORS configuration. */
const corsConfig: ICorsConfig = {
  origin,
  credentials,
};

export default corsConfig;