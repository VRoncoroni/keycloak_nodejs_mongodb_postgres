import { z } from 'zod';

const booleanish = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  MONGODB_URI: z.string().min(1).default('mongodb://localhost:27017/items'),
  // Issuer exactly as it appears in the `iss` claim of the tokens (public URL of the realm).
  KEYCLOAK_ISSUER: z.url().default('http://localhost:8080/realms/MyRealm'),
  // Where the API downloads the realm signing keys. Defaults to the issuer's JWKS endpoint,
  // override it when the API reaches Keycloak through another hostname (e.g. inside Docker).
  KEYCLOAK_JWKS_URI: z.url().optional(),
  // Client the tokens must have been issued to (`azp` claim).
  KEYCLOAK_CLIENT_ID: z.string().min(1).default('node-client'),
  // Comma-separated list of origins allowed by CORS.
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:4000')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
  // Set when the API runs behind a reverse proxy (see Express "trust proxy" setting).
  TRUST_PROXY: booleanish.default(false),
});

/**
 * Parses and validates the configuration from environment variables.
 * Throws an explicit error listing every invalid variable.
 *
 * @param {NodeJS.ProcessEnv} env
 */
export function loadConfig(env = process.env) {
  const result = schema.safeParse(env);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid configuration:\n${details}`);
  }
  const config = result.data;
  return {
    ...config,
    KEYCLOAK_JWKS_URI:
      config.KEYCLOAK_JWKS_URI ??
      `${config.KEYCLOAK_ISSUER.replace(/\/$/, '')}/protocol/openid-connect/certs`,
  };
}
