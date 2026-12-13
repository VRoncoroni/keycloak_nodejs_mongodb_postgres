import { createRemoteJWKSet, errors as joseErrors, jwtVerify } from 'jose';
import { HttpError } from '../errors.js';

/**
 * Creates a middleware validating Keycloak access tokens sent as `Authorization: Bearer <jwt>`.
 *
 * The signature is checked against the realm public keys (JWKS, cached and rotated
 * automatically), as well as the issuer, the expiry and the authorized party (`azp`).
 *
 * @param {object} options
 * @param {string} options.issuer Expected `iss` claim.
 * @param {string} options.clientId Expected `azp` claim.
 * @param {string} [options.jwksUri] JWKS endpoint (ignored when `keyResolver` is provided).
 * @param {import('jose').JWTVerifyGetKey} [options.keyResolver] Custom key resolver (tests).
 */
export function createAuthMiddleware({ issuer, clientId, jwksUri, keyResolver }) {
  const getKey = keyResolver ?? createRemoteJWKSet(new URL(jwksUri));

  return async function authenticate(req, _res, next) {
    const header = req.get('authorization') ?? '';
    const [scheme, token] = header.split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !token) {
      return next(new HttpError(401, 'Missing bearer token'));
    }

    try {
      const { payload } = await jwtVerify(token, getKey, {
        issuer,
        algorithms: ['RS256', 'RS384', 'RS512', 'PS256', 'PS384', 'PS512', 'ES256', 'ES384'],
        typ: 'JWT',
        requiredClaims: ['sub', 'exp', 'iat'],
      });
      if (payload.azp !== clientId) {
        return next(new HttpError(401, 'Token was not issued for this client'));
      }
      req.user = {
        id: payload.sub,
        username: payload.preferred_username,
        roles: payload.realm_access?.roles ?? [],
      };
      return next();
    } catch (error) {
      if (error instanceof joseErrors.JOSEError) {
        req.log?.debug({ err: error }, 'Rejected access token');
        return next(new HttpError(401, 'Invalid or expired token'));
      }
      // JWKS endpoint unreachable, etc.
      return next(error);
    }
  };
}
