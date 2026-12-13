/** Settings of the stack under test. Defaults match `.env.example`. */
export const env = {
  keycloakUrl: process.env.KEYCLOAK_URL ?? 'http://localhost:8080',
  realm: process.env.KEYCLOAK_REALM ?? 'MyRealm',
  adminUsername: process.env.KC_BOOTSTRAP_ADMIN_USERNAME ?? 'admin',
  adminPassword: process.env.KC_BOOTSTRAP_ADMIN_PASSWORD ?? 'change-me-keycloak',
  apiUrl: process.env.API_URL ?? 'http://localhost:3000',
};

/** Test user created by the global setup. */
export const testUser = {
  username: 'e2e-user',
  password: 'E2e-Passw0rd!',
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'e2e-user@example.com',
};
