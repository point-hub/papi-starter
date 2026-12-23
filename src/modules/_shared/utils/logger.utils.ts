
/**
 * Debug logger for Bun / Node.js. Import and use directly, no setup.
 * Format: TIME [RID: request_id] MODULE › Feature › Layer : message data
 * Module, feature, layer, and request_id are all optional.
 *
 * Turn on debug:  DEBUG=true bun app.ts
 * Turn off debug: bun app.ts
 *
 * Usage:
 *   import { logger } from './logger.utils';
 *
 *   const log = logger.withContext({
 *     module: 'Users',
 *     feature: 'Login',
 *     layer: 'Controller',
 *     request_id: 'req-1',
 *   });
 *
 *   log.debug('Request received', {
 *     data: { email: 'a@b.com', password: 'x' },
 *     redact_fields: ['password'],
 *   });
 *
 *   logger.debug('Server started', {
 *     request_id: 'req-2',
 *   });
 */

import { inspect } from 'node:util';

import { mask } from './redact.utils';

// ---------- config ----------

const isEnabled = () => process.env['DEBUG'] === 'true';
const useColor = () => !process.env['NO_COLOR'];

// ---------- colors ----------

const codes = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  gray: '\x1b[90m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
  yellow: '\x1b[33m',
  green: '\x1b[32m',
  magenta: '\x1b[35m',
  blue: '\x1b[34m',
} as const;

type Color = keyof typeof codes;

const paint = (color: Color, text: string): string =>
  useColor() ? `${codes[color]}${text}${codes.reset}` : text;

// ---------- layers ----------

export type Layer = 'Controller' | 'UseCase' | 'Repository' | 'Test';

const layerColor: Record<Layer, Color> = {
  Controller: 'green',
  UseCase: 'magenta',
  Repository: 'blue',
  Test: 'green',
};

// ---------- options ----------

export interface LoggerContext {
  module?: string;
  feature?: string;
  layer?: Layer;
  request_id?: string;
}

export interface LogOptions {
  data?: unknown;
  request_id?: string;
  /** Dotted paths whose values are replaced with [REDACTED]. */
  redact_fields?: readonly string[];
}

export interface LoggerOptions extends LoggerContext, LogOptions { }

// ---------- logger types ----------

export interface ILogger {
  debug(message: string, options?: LogOptions): void;
  error(message: string, options?: LogOptions): void;
}

export interface ILoggerFactory {
  debug(message: string, options?: LoggerOptions): void;
  error(message: string, options?: LoggerOptions): void;
  withContext(context: LoggerContext): ILogger;
}

// ---------- formatting ----------

const formatScope = (context: LoggerContext, isError = false): string => {
  const { module, feature, layer } = context;
  const parts: string[] = [];

  if (module) {
    parts.push(
      paint(isError ? 'red' : 'cyan', paint('bold', module.toUpperCase())),
    );
  }

  if (feature) {
    parts.push(paint(isError ? 'red' : 'yellow', feature));
  }

  if (layer) {
    parts.push(paint(isError ? 'red' : layerColor[layer], layer));
  }

  return parts.length
    ? parts.join(paint('gray', ' › ')) + paint('gray', ' : ')
    : '';
};

const formatMessage = (
  message: string,
  context: LoggerContext,
  isError = false,
): string => {
  const timestamp = paint(
    'gray',
    new Date().toLocaleTimeString('en-GB'),
  );

  const requestId = context.request_id
    ? paint('cyan', context.request_id)
    : '';

  const level = isError
    ? `${paint('bold', paint('red', '[ERROR]'))} `
    : '';

  return `${timestamp} [RID: ${requestId}] ${formatScope(context, isError)}${level}${message}`;
};

const writeLog = (
  method: 'debug' | 'error',
  message: string,
  context: LoggerContext,
  options: LogOptions = {},
): void => {
  if (method === 'debug' && !isEnabled()) return;

  const { data, redact_fields = [] } = options;
  const line = formatMessage(message, context, method === 'error');

  const output = method === 'error' ? console.error : console.debug;

  if (data === undefined) {
    output(line);
    return;
  }

  output(
    line,
    inspect(mask(data, redact_fields), {
      colors: useColor(),
      depth: 20,
    }),
  );
};

// ---------- logger ----------

export const logger: ILoggerFactory = {
  debug(message: string, options: LoggerOptions = {}) {
    const {
      module,
      feature,
      layer,
      request_id,
      ...logOptions
    } = options;

    writeLog(
      'debug',
      message,
      { module, feature, layer, request_id },
      logOptions,
    );
  },

  error(message: string, options: LoggerOptions = {}) {
    const {
      module,
      feature,
      layer,
      request_id,
      ...logOptions
    } = options;

    writeLog(
      'error',
      message,
      { module, feature, layer, request_id },
      logOptions,
    );
  },

  withContext(context: LoggerContext): ILogger {
    return {
      debug(message: string, options: LogOptions = {}) {
        writeLog(
          'debug',
          message,
          {
            ...context,
            request_id: options.request_id ?? context.request_id,
          },
          options,
        );
      },

      error(message: string, options: LogOptions = {}) {
        writeLog(
          'error',
          message,
          {
            ...context,
            request_id: options.request_id ?? context.request_id,
          },
          options,
        );
      },
    };
  },
};
