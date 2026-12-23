
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  spyOn,
} from 'bun:test';

import { EmailService } from './email.service';

describe('EmailService', () => {
  const templatePath = 'emails/__test__.hbs';
  const templateFile = `./src/${templatePath}`;

  let fetchSpy: ReturnType<typeof spyOn>;

  beforeAll(async () => {
    await Bun.write(
      templateFile,
      '<h1>Hello {{name}}</h1><p>{{message}}</p>',
    );

    fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(null, { status: 200 }),
    );
  });

  afterEach(() => {
    fetchSpy.mockClear();
  });

  afterAll(async () => {
    fetchSpy.mockRestore();

    if (await Bun.file(templateFile).exists()) {
      await Bun.file(templateFile).delete();
    }
  });

  describe('renderTemplate', () => {
    it('renders template with context', async () => {
      const response = await EmailService.renderTemplate(templatePath, {
        name: 'John',
        message: 'Welcome to our application.',
      });

      expect(response).toBe(
        '<h1>Hello John</h1><p>Welcome to our application.</p>',
      );
    });

    it('renders template with empty context', async () => {
      const response = await EmailService.renderTemplate(templatePath);

      expect(response).toBe('<h1>Hello </h1><p></p>');
    });

    it('throws an error when template does not exist', async () => {
      let error: unknown;

      try {
        await EmailService.renderTemplate('emails/not-found.hbs');
      } catch (caughtError) {
        error = caughtError;
      }

      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toBe(
        'Email template not found: emails/not-found.hbs',
      );
    });
  });

  describe('send', () => {
    it('sends email with rendered HTML', async () => {
      await EmailService.send({
        to: 'john@example.com',
        subject: 'Welcome',
        template: templatePath,
        context: {
          name: 'John',
          message: 'Welcome to our application.',
        },
      });

      expect(fetchSpy).toHaveBeenCalledTimes(1);

      const [url, options] = fetchSpy.mock.calls[0] as [
        string | URL | Request,
        Parameters<typeof fetch>[1],
      ];

      expect(url).toBeDefined();
      expect(options?.method).toBe('POST');
      expect(options?.headers).toEqual({
        'Content-Type': 'application/json',
      });

      expect(JSON.parse(options?.body as string)).toEqual({
        to: 'john@example.com',
        subject: 'Welcome',
        html: '<h1>Hello John</h1><p>Welcome to our application.</p>',
      });
    });

    it('does not send email when template does not exist', async () => {
      let error: unknown;

      try {
        await EmailService.send({
          to: 'john@example.com',
          subject: 'Welcome',
          template: 'emails/not-found.hbs',
          context: {},
        });
      } catch (caughtError) {
        error = caughtError;
      }

      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toBe(
        'Email template not found: emails/not-found.hbs',
      );

      expect(fetchSpy).not.toHaveBeenCalled();
    });
  });
});
