import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { loadConfig } from '../src/config.js';
import { createLogger } from '../src/logger.js';

export const ISSUER = 'http://keycloak.test/realms/MyRealm';
export const CLIENT_ID = 'node-client';

export const testConfig = loadConfig({
  NODE_ENV: 'test',
  KEYCLOAK_ISSUER: ISSUER,
  KEYCLOAK_CLIENT_ID: CLIENT_ID,
  CORS_ORIGINS: 'http://localhost:4000',
  RATE_LIMIT_MAX: '1000',
  MONGODB_URI: process.env.MONGODB_URI ?? 'mongodb://localhost:27017/items-test',
});

export const silentLogger = createLogger(process.env.TEST_LOG_LEVEL ?? 'silent');

/** Creates a signing key pair and the matching JWKS resolver, mimicking a Keycloak realm. */
export async function createTestRealm() {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'test-key', alg: 'RS256', use: 'sig' };
  const keyResolver = createLocalJWKSet({ keys: [jwk] });

  /** Signs an access token. `overrides` replaces claims, `options` tweaks the header/expiry. */
  async function signToken(overrides = {}, { expiresIn = '5m', key = privateKey } = {}) {
    return new SignJWT({ azp: CLIENT_ID, preferred_username: 'alice', ...overrides })
      .setProtectedHeader({ alg: 'RS256', kid: 'test-key', typ: 'JWT' })
      .setIssuer(overrides.iss ?? ISSUER)
      .setSubject(overrides.sub ?? 'user-1')
      .setIssuedAt()
      .setExpirationTime(expiresIn)
      .sign(key);
  }

  return { keyResolver, signToken };
}
