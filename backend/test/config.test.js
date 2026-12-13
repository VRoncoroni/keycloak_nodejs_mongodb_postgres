import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

describe('loadConfig', () => {
  it('applies defaults', () => {
    const config = loadConfig({});
    expect(config.PORT).toBe(3000);
    expect(config.CORS_ORIGINS).toEqual(['http://localhost:4000']);
    expect(config.TRUST_PROXY).toBe(false);
  });

  it('derives the JWKS URI from the issuer', () => {
    const config = loadConfig({ KEYCLOAK_ISSUER: 'http://kc:8080/realms/R/' });
    expect(config.KEYCLOAK_JWKS_URI).toBe('http://kc:8080/realms/R/protocol/openid-connect/certs');
  });

  it('parses comma separated origins and booleans', () => {
    const config = loadConfig({ CORS_ORIGINS: 'http://a.test, http://b.test', TRUST_PROXY: '1' });
    expect(config.CORS_ORIGINS).toEqual(['http://a.test', 'http://b.test']);
    expect(config.TRUST_PROXY).toBe(true);
  });

  it('rejects invalid values with an explicit message', () => {
    expect(() => loadConfig({ PORT: 'abc', KEYCLOAK_ISSUER: 'not-a-url' })).toThrow(
      /PORT[\s\S]*KEYCLOAK_ISSUER/,
    );
  });
});
