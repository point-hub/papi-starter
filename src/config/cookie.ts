/**
 * Configuration options for cookie handling.
 */
export interface ICookieConfig {
  /** Secret key used to sign and verify cookies. */
  secret: string;
}

/** Cookie secret loaded from the `COOKIE_SECRET` environment variable. */
export const secret = process.env['COOKIE_SECRET'] ?? '';

/** Default cookie configuration. */
const cookieConfig: ICookieConfig = {
  secret,
};

export default cookieConfig;