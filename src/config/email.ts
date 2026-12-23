/**
 * Configuration options for the email service.
 */
export interface IEmailConfig {
  /** API endpoint used to send emails. */
  endpoint: string;
}

/** Email service endpoint loaded from the `EMAIL_ENDPOINT` environment variable. */
export const endpoint = process.env['EMAIL_ENDPOINT'] ?? '';

/** Default email configuration. */
const emailConfig: IEmailConfig = {
  endpoint,
};

export default emailConfig;