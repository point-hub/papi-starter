/**
 * Configuration options for authentication.
 */
export interface IAuthConfig {
  /** Issuer identifier used to identify the JWT token issuer. */
  issuer: string;

  /** Secret key used to sign and verify JWT tokens. */
  secret: string;
}

/** JWT issuer loaded from the `JWT_ISSUER` environment variable. */
export const issuer = process.env['JWT_ISSUER'] ?? 'auth-domain';

/** JWT secret loaded from the `JWT_SECRET` environment variable. */
export const secret = process.env['JWT_SECRET'] ?? 'secret123';

/** Default authentication configuration. */
const authConfig: IAuthConfig = { issuer, secret };

export default authConfig;