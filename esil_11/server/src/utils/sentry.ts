import * as Sentry from '@sentry/node';
import logger from './logger';

/**
 * Инициализация Sentry для backend.
 * Ничего не делает если SENTRY_DSN не задан — safe no-op.
 */
export function initSentry(): void {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) {
    logger.info('Sentry: SENTRY_DSN not set — error tracking disabled');
    return;
  }

  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV || 'development',
    release: process.env.npm_package_version || '1.0.0',

    // Capture 100 % of errors, sample 20 % of transactions (adjust for traffic)
    tracesSampleRate: parseFloat(process.env.SENTRY_TRACES_SAMPLE_RATE || '0.2'),

    // Strip sensitive data from request bodies
    beforeSend(event) {
      if (event.request?.data) {
        const scrub = (obj: Record<string, any>) => {
          const sensitive = ['password', 'token', 'jwt_secret', 'authorization', 'cookie', 'iin'];
          for (const key of Object.keys(obj)) {
            if (sensitive.some(s => key.toLowerCase().includes(s))) {
              obj[key] = '[REDACTED]';
            }
          }
          return obj;
        };
        if (typeof event.request.data === 'object') {
          event.request.data = scrub(event.request.data as Record<string, any>);
        }
      }
      // Remove cookies and authorization headers
      if (event.request?.headers) {
        delete event.request.headers['cookie'];
        delete event.request.headers['authorization'];
      }
      return event;
    },

    // Ignore common noise
    ignoreErrors: [
      'ECONNRESET',
      'EPIPE',
      'ERR_STREAM_PREMATURE_CLOSE',
    ],
  });

  logger.info('Sentry: initialized', {
    environment: process.env.NODE_ENV,
    dsn: dsn.replace(/\/\/.*@/, '//***@'), // mask token in logs
  });
}

/**
 * Setup Sentry Express error handler (v8 API).
 * Call AFTER all routes are registered.
 */
export function setupSentryErrorHandler(app: import('express').Express): void {
  if (process.env.SENTRY_DSN) {
    Sentry.setupExpressErrorHandler(app);
  }
}

export { Sentry };
