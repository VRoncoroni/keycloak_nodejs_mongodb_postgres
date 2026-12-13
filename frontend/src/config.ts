/** Runtime configuration, injected by Vite at build time (see `.env.example`). */
export const config = {
  apiUrl: import.meta.env.VITE_API_URL ?? 'http://localhost:3000',
  keycloak: {
    url: import.meta.env.VITE_KEYCLOAK_URL ?? 'http://localhost:8080',
    realm: import.meta.env.VITE_KEYCLOAK_REALM ?? 'MyRealm',
    clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID ?? 'node-client',
  },
} as const;
