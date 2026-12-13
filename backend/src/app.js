import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { isDatabaseReady } from './db.js';
import { createAuthMiddleware } from './middlewares/auth.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import { createItemsRouter } from './routes/items.js';

/**
 * Builds the Express application. No network listener nor database connection is opened here,
 * which keeps the app easy to test.
 *
 * @param {ReturnType<import('./config.js').loadConfig>} config
 * @param {object} deps
 * @param {import('pino').Logger} deps.logger
 * @param {import('jose').JWTVerifyGetKey} [deps.keyResolver] Overrides the remote JWKS (tests).
 */
export function createApp(config, { logger, keyResolver } = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', config.TRUST_PROXY);

  app.use(
    pinoHttp({
      logger,
      // Health probes would flood the logs.
      autoLogging: { ignore: (req) => req.url === '/health' || req.url === '/ready' },
    }),
  );
  app.use(helmet());
  app.use(
    cors({
      origin: config.CORS_ORIGINS,
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
      allowedHeaders: ['Authorization', 'Content-Type'],
      maxAge: 600,
    }),
  );
  app.use(express.json({ limit: '10kb' }));

  app.get('/', (_req, res) => {
    res.json({ message: 'Public route!' });
  });
  // Liveness probe: the process is up.
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  // Readiness probe: the API can serve requests.
  app.get('/ready', (_req, res) => {
    const ready = isDatabaseReady();
    res.status(ready ? 200 : 503).json({ status: ready ? 'ready' : 'unavailable' });
  });

  const authenticate = createAuthMiddleware({
    issuer: config.KEYCLOAK_ISSUER,
    clientId: config.KEYCLOAK_CLIENT_ID,
    jwksUri: config.KEYCLOAK_JWKS_URI,
    keyResolver,
  });
  const apiLimiter = rateLimit({
    windowMs: config.RATE_LIMIT_WINDOW_MS,
    limit: config.RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Too many requests, please try again later' },
  });

  app.use('/api/me', apiLimiter, authenticate, createItemsRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
