import { copyrightYear, Handlebars } from '@point-hub/express-utils';

import emailServiceConfig from '@/config/email';

/**
 * Email data required to send an email.
 */
export interface IData {
  /** Recipient email address. */
  to: string;

  /** Email subject. */
  subject: string;

  /** Path to the Handlebars email template relative to the `src` directory. */
  template: string;

  /** Data passed to the Handlebars template. */
  context: Record<string, unknown>;
}

/**
 * Defines the email service contract.
 */
export interface IEmailService {
  /**
   * Renders an email template and sends it to the recipient.
   *
   * @param data - Email data including recipient, subject, template, and context.
   * @returns A promise that resolves when the email request completes.
   */
  send(data: IData): Promise<void>;

  /**
   * Renders a Handlebars email template into HTML.
   *
   * @param path - Path to the email template relative to the `src` directory.
   * @param context - Data passed to the template.
   * @returns A promise that resolves to the rendered HTML.
   */
  renderTemplate(path: string, context?: Record<string, unknown>): Promise<string>;
}

/**
 * Initializes Handlebars with email partials and helpers.
 *
 * Initialization runs only once per application instance.
 *
 * @returns A function that initializes Handlebars if it has not been initialized.
 */
const initHandlebars = (() => {
  let initialized = false;

  return async () => {
    if (initialized) return;
    initialized = true;

    // Partials
    const header = await Bun.file(`${import.meta.dir}/../emails/header.hbs`).text();
    Handlebars.registerPartial('header', Handlebars.compile(header));

    const footer = await Bun.file(`${import.meta.dir}/../emails/footer.hbs`).text();
    Handlebars.registerPartial('footer', Handlebars.compile(footer));

    // Helpers
    Handlebars.registerHelper('appName', () => 'Starter App');
    Handlebars.registerHelper('copyrightYear', copyrightYear);
  };
})();

/**
 * Renders a Handlebars email template into HTML.
 *
 * Initializes Handlebars before rendering the template.
 *
 * @param path - Path to the email template relative to the `src` directory.
 * @param context - Data passed to the template. Defaults to an empty object.
 * @returns A promise that resolves to the rendered HTML.
 * @throws {Error} If the specified email template does not exist.
 */
const renderTemplate = async (
  path: string,
  context: Record<string, unknown> = {},
): Promise<string> => {
  await initHandlebars();

  const file = Bun.file(`./src/${path}`);
  if (!(await file.exists())) {
    throw new Error(`Email template not found: ${path}`);
  }

  return Handlebars.render(await file.text(), context);
};

/**
 * Renders and sends an email using the configured email service endpoint.
 *
 * @param data - Email data including recipient, subject, template, and context.
 * @returns A promise that resolves when the email request completes.
 */
const send = async (data: IData): Promise<void> => {
  const html = await renderTemplate(data.template, data.context);

  await fetch(emailServiceConfig.endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      to: data.to,
      subject: data.subject,
      html,
    }),
  });
};

/**
 * Provides email-related operations through a singleton service.
 */
export const EmailService: IEmailService = {
  send,
  renderTemplate,
};