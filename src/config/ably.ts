/**
 * Configuration options for the Ably integration.
 */
export interface IAblyConfig {
  /** Ably API key used to authenticate with Ably. */
  ablyApiKey: string;
}

/** Ably API key loaded from the `ABLY_API_KEY` environment variable. */
export const ablyApiKey = process.env['ABLY_API_KEY'] ?? '';

/** Default Ably configuration. */
const ablyConfig: IAblyConfig = { ablyApiKey };

export default ablyConfig;