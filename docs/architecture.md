# Architecture

## Components

```mermaid
flowchart TB
  subgraph Browser
    SPA["React SPA (keycloak-js)"]
  end
  subgraph Docker Compose
    FE["frontend<br/>nginx :8080 → localhost:4000"]
    API["backend<br/>Express :3000"]
    KC["keycloak :8080<br/>management :9000"]
    PG[(postgres)]
    MG[(mongodb)]
  end
  SPA -- "static files" --> FE
  SPA -- "OIDC (login, token refresh, logout)" --> KC
  SPA -- "REST + Bearer token" --> API
  API -- "JWKS (internal hostname)" --> KC
  API --> MG
  KC --> PG
```

Networks isolate the services: `postgres` is only reachable by Keycloak, `mongodb` only by the
API (and the loopback interface of the host for development).

## Authentication flow

```mermaid
sequenceDiagram
  participant U as Browser (SPA)
  participant K as Keycloak
  participant A as API
  U->>K: Authorization request + PKCE code_challenge (S256)
  K->>U: Login page, then redirect with an authorization code
  U->>K: Code + code_verifier
  K->>U: Access token (JWT, 30 min) + refresh token
  loop Every API call
    U->>K: updateToken(30) when the token expires in less than 30 s
    U->>A: Authorization: Bearer <access token>
    A->>A: Verify signature (cached JWKS), iss, exp, azp
    A->>U: JSON response
  end
  U->>K: Logout (redirect back to the SPA)
```

Design decisions:

- **Public client + PKCE.** A browser application cannot keep a secret; PKCE protects the
  authorization code. The implicit flow and the password grant are disabled.
- **Stateless, bearer-only API.** No session, no cookie: nothing to protect against CSRF and the
  API scales horizontally. Keycloak's Node.js adapter (`keycloak-connect`) is deprecated; generic
  OIDC/JWT validation with `jose` is the recommended replacement.
- **Fixed issuer.** `KC_HOSTNAME` pins the issuer to the public URL while the API downloads the
  keys through the internal `keycloak` hostname (`KEYCLOAK_JWKS_URI`).
- **Authorized party check.** The API only accepts tokens issued to `node-client` (`azp`), so a
  token obtained by another client of the realm is rejected.
- **Keys are cached** by `jose` and refreshed when an unknown `kid` appears, which supports key
  rotation without restarting the API.

## Backend

```
src/
├── server.js              process entry point: config, DB connection, listen, graceful shutdown
├── app.js                 createApp(config, { logger, keyResolver }): pure, used by the tests
├── config.js              environment validation (zod) with explicit errors
├── db.js                  mongoose connection, sanitizeFilter, readiness
├── logger.js              pino with credential redaction
├── errors.js              HttpError(status, message)
├── middlewares/
│   ├── auth.js            bearer token verification → req.user = { id, username, roles }
│   └── errorHandler.js    404 + central error handler (no internal details leaked)
├── models/user.js         { userId (Keycloak sub), itemList[], timestamps }
└── routes/items.js        /api/me routes, zod validation, atomic updates
```

Request pipeline: `pino-http` → `helmet` → `cors` → `express.json({ limit: 10kb })` → public
routes → (`/api/me`) rate limiter → authentication → router → 404 → error handler.

Atomic updates:

- Add: `findOneAndUpdate({ userId, 'itemList.499': { $exists: false } }, { $push })` — the
  capacity check and the write are a single operation.
- Remove: an update pipeline rebuilds the array without the element at `index`, filtered on
  `'itemList.<index>': { $exists: true }`.
- Create: `updateOne(..., { $setOnInsert }, { upsert: true })`, a duplicate key error from a
  concurrent request is treated as "already exists".

## Frontend

```
src/
├── main.tsx               initialises Keycloak once, then renders <App/> (or an error screen)
├── config.ts              VITE_* configuration
├── auth/keycloak.ts       adapter instance, getAccessToken() (refresh), logout()
├── api/client.ts          axios instance: base URL, timeout, token interceptor, error helpers
├── api/items.ts           typed API calls
├── hooks/useItems.ts      list state machine: loading | missing | error | ready
└── components/            App, ItemsPage, ItemRow, AddItemForm, Spinner (+ tests)
```

The server is the source of truth: every mutation returns the full list and the UI replaces its
state with it, so indexes used for deletion always match the server.

## Testing strategy

| Level      | Tool                         | What is covered                                                                                                                                       |
| ---------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| API unit   | Vitest                       | Configuration parsing and validation                                                                                                                  |
| API        | Vitest + Supertest + MongoDB | Token validation (missing, malformed, expired, wrong issuer/client/key), CORS, headers, every route, validation, concurrency, isolation between users |
| Frontend   | Vitest + Testing Library     | Form behaviour, list rendering, create/add/remove flows, error handling                                                                               |
| End-to-end | Playwright + Docker Compose  | Real Keycloak login (PKCE), list management, persistence, logout, no console/CSP errors                                                               |
