/**
 * Configuration options for the API.
 */
export interface IApiConfig {
  /** Base URL used for API requests. */
  baseUrl: string;

  /** Client application URL. */
  clientUrl: string;
}

/** API base URL loaded from the `BASE_URL` environment variable. */
export const baseUrl = `${process.env['BASE_URL']}`;

/** Client application URL loaded from the `CLIENT_URL` environment variable. */
export const clientUrl = `${process.env['CLIENT_URL']}`;

/** Default API configuration. */
const apiConfig: IApiConfig = { baseUrl, clientUrl };

export default apiConfig;