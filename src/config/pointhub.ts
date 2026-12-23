/**
 * Configuration options for Pointhub.
 */
export interface IPointhubConfig {
  /** Secret key used for Pointhub internal operations. */
  secret: string;
}

/** Pointhub secret loaded from the `POINTHUB_SECRET` environment variable. */
export const secret = process.env['POINTHUB_SECRET'] ?? '';

/** Default Pointhub configuration. */
const pointhubConfig: IPointhubConfig = { secret };

export default pointhubConfig;