import { pino } from 'pino';

/** Creates the application logger. Credentials are redacted from request logs. */
export function createLogger(level = 'info') {
  return pino({
    level,
    redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
  });
}
