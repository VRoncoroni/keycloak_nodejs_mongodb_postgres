import { HttpError } from '../errors.js';

/** Fallback handler for unknown routes. */
export function notFoundHandler(_req, _res, next) {
  next(new HttpError(404, 'Not found'));
}

/**
 * Centralised error handler. Internal details are logged but never sent to the client.
 */
// Express identifies error handlers by their arity: the 4 parameters are required.
export function errorHandler(err, req, res, _next) {
  // Errors raised by body-parser (invalid JSON, payload too large...) carry a status.
  const status = err instanceof HttpError ? err.status : (err.status ?? err.statusCode ?? 500);

  if (status >= 500) {
    req.log?.error({ err }, 'Unhandled error');
  }
  if (status === 401) {
    res.set('WWW-Authenticate', 'Bearer');
  }

  const message =
    err instanceof HttpError || (status < 500 && err.expose)
      ? err.message
      : 'Internal server error';
  res.status(status).json({ message });
}
