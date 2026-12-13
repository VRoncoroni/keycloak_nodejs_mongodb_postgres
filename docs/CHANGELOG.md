# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [2.0.0] - 2026-12-13

Complete modernisation of the project: security fixes, dependency upgrades, refactoring, tests,
CI and documentation. Details: [security](security.md), [upgrades](upgrades.md),
[migration guide](migration-guide.md).

### Security

- Fixed **51 known vulnerabilities** reported by `npm audit` (backend: 20 including 5 critical;
  frontend: 31 including 2 critical). All projects now report **0 vulnerabilities**.
- Replaced the deprecated `keycloak-connect` adapter (vulnerable through its dependencies) with standard JWT
  verification (`jose`): signature against the realm JWKS, issuer, expiry and `azp` checks.
- Removed `express-session` with an in-memory store and a hard-coded secret (`'mySecret'`): the
  API is now stateless.
- Removed hard-coded credentials from `docker-compose.yml`; every secret comes from a git-ignored
  `.env` file and Compose refuses to start when one is missing.
- Restricted CORS to the frontend origin (was `*`).
- Added Helmet security headers, rate limiting, a 10 kB JSON body limit and strict input
  validation.
- Error responses no longer leak internal error objects (stack traces, MongoDB details).
- Fixed a bug where a non-numeric index (`DELETE /remove-item/abc`) deleted the first item.
- MongoDB now requires authentication; the API uses a least-privilege user.
- All published ports are bound to `127.0.0.1`; containers run as non-root, with
  `no-new-privileges` and all Linux capabilities dropped.
- Removed `mongo-express` (unmaintained image on Node 18, default session secret).
- Realm hardening: brute-force detection enabled, password grant (`directAccessGrantsEnabled`)
  disabled on the public SPA client, PKCE `S256` enforced.
- The SPA is served by nginx with a strict Content-Security-Policy.

### Changed

- **Breaking — API routes** are now RESTful and return the full list after each mutation (see the
  [migration guide](migration-guide.md#api-clients)):
  `GET /get-items` → `GET /api/me/items`, `POST /init-user` → `PUT /api/me`,
  `POST /add-item {newitem}` → `POST /api/me/items {item}`,
  `DELETE /remove-item/:index` → `DELETE /api/me/items/:index`.
- `PUT /api/me` is idempotent (`201` then `200`) instead of failing with `500` on the second call.
- Status codes: `201` on creation, `400` validation, `401` (with `WWW-Authenticate`), `404`,
  `409` when a list is full.
- List mutations are atomic MongoDB operations (`$push`, pipeline update) instead of
  read-modify-write, which lost updates under concurrent requests.
- Keycloak `legacy` (WildFly) image replaced by Keycloak 26.8 (Quarkus); the `/auth` context path
  is gone.
- Directory layout: `nodejs/` → `backend/`, `react/react-front/` → `frontend/`,
  `keycloak-postgres.yml` → `docker-compose.yml`, `realm-export.json` → `keycloak/`.
- Frontend: configuration through `VITE_*` variables instead of hard-coded URLs; access token
  refreshed automatically before each API call (it used to expire after 30 minutes); the list
  always reflects the server response; Keycloak initialised once before rendering.
- Frontend: accessible markup (real `<button>`s with labels, `<form>` so Enter submits, `<ul>`
  list, live regions), success toasts for every `2xx` (a `201` used to be shown as an error).
- Frontend: `react-loader-spinner` replaced by a CSS spinner.
- Backend: code split into config / db / middlewares / models / routes with an app factory,
  centralised error handling, structured logging (pino, credentials redacted), graceful shutdown,
  `/health` and `/ready` probes, configuration validated with zod.

### Added

- Dockerfiles for the API (multi-stage, production dependencies only, non-root, healthcheck) and
  the frontend (Vite build served by unprivileged nginx).
- Health checks and startup ordering for every Compose service.
- Tests: 24 API tests (Vitest + Supertest, real MongoDB), 13 frontend tests (Vitest + Testing
  Library), Playwright end-to-end tests against the full stack.
- GitHub Actions CI (lint, format, type check, tests on Node 22/24/26, audit, end-to-end) and
  Dependabot.
- ESLint 10 flat configurations, shared Prettier and EditorConfig settings, `.nvmrc`.
- English README and this `docs/` folder.

### Removed

- `keycloak-connect`, `express-session`, `react-loader-spinner`, `mongo-express`.
- `nodejs/keycloak.json` (hard-coded realm public key, now fetched from the JWKS endpoint).
- Committed `./mongodb` data directory bind mount (replaced by a named volume).

## [1.0.0]

Initial version: Express 4 + `keycloak-connect`, React 18 + Vite 5, Keycloak `legacy` image.
