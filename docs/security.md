# Security fixes

This document lists the security problems found in version 1.x and how version 2.0 fixes them.

## 1. Vulnerable dependencies

`npm audit` on the 1.x lock files:

| Project  | Critical | High | Moderate | Low | Total  |
| -------- | -------- | ---- | -------- | --- | ------ |
| backend  | 5        | 7    | 3        | 5   | **20** |
| frontend | 2        | 14   | 14       | 1   | **31** |

After the upgrade, `npm audit` reports **0 vulnerabilities** in `backend/`, `frontend/` and `e2e/`.
The CI fails as soon as a moderate (or higher) vulnerability appears, and Dependabot proposes
updates weekly.

### Backend (selection)

| Package                                                                            | Severity   | Problem                                                                   | Fix                                         |
| ---------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------- | ------------------------------------------- |
| `mongoose` / `mongodb`                                                             | critical   | Search injection via `$where` in `populate().match`, driver advisories    | Mongoose 9                                  |
| `elliptic`, `bn.js`                                                                | critical   | Signature forgery / private key extraction (pulled by `keycloak-connect`) | `keycloak-connect` removed, `jose` used     |
| `form-data`                                                                        | critical   | Unsafe random boundary                                                    | Dependency removed (via `keycloak-connect`) |
| `proxy-addr`                                                                       | critical   | IP spoofing through IPv4-mapped IPv6 trusted subnet                       | Express 5                                   |
| `express`, `body-parser`, `path-to-regexp`, `send`, `serve-static`, `qs`, `cookie` | high → low | Open redirect, XSS, ReDoS, DoS                                            | Express 5                                   |
| `keycloak-connect`, `axios`, `chromedriver`, `extract-zip`, `follow-redirects`     | high       | Vulnerable transitive dependencies of the adapter                         | `keycloak-connect` removed                  |
| `express-session`, `on-headers`                                                    | low        | Header manipulation                                                       | Sessions removed (stateless API)            |

### Frontend (selection)

| Package                                                                                                                              | Severity            | Problem                                                     | Fix                                    |
| ------------------------------------------------------------------------------------------------------------------------------------ | ------------------- | ----------------------------------------------------------- | -------------------------------------- |
| `axios`                                                                                                                              | high                | SSRF, credential leakage, prototype pollution gadgets, DoS  | axios 1.22                             |
| `vite`, `esbuild`, `rollup`                                                                                                          | high                | Dev server file disclosure (`server.fs.deny` bypasses), XSS | Vite 8                                 |
| `cross-spawn`                                                                                                                        | critical            | ReDoS / command injection                                   | Updated toolchain                      |
| `form-data`, `follow-redirects`                                                                                                      | critical / moderate | Unsafe boundary, credential leakage on redirect             | axios 1.22                             |
| `brace-expansion`, `braces`, `micromatch`, `minimatch`, `picomatch`, `nanoid`, `postcss`, `js-yaml`, `lodash`, `flatted`, `ajv`, ... | high / moderate     | ReDoS, DoS, prototype pollution                             | ESLint 10, Vite 8, TypeScript-ESLint 8 |

## 2. Authentication and session handling

| Problem (1.x)                                                                                                                                                   | Fix (2.0)                                                                                                                                                                          |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `keycloak-connect` is deprecated by the Keycloak project and pulled vulnerable crypto libraries.                                                                | Access tokens verified with [`jose`](https://github.com/panva/jose): signature (JWKS, cached, key rotation supported), `iss`, `exp`, `typ`, allowed algorithms, `azp` = client id. |
| The realm public key was hard-coded in `nodejs/keycloak.json`: a key rotation broke the API.                                                                    | Keys fetched from the realm JWKS endpoint.                                                                                                                                         |
| `express-session` with `MemoryStore` (memory leak, not production-safe), hard-coded secret `mySecret`, `saveUninitialized: true` created a session per request. | Sessions removed: a bearer-only API does not need them.                                                                                                                            |
| `keycloak.middleware({ admin: '/' })` exposed Keycloak admin callbacks on `/`.                                                                                  | Removed.                                                                                                                                                                           |
| Tokens were never refreshed in the SPA: calls failed after the 30 minutes access token lifespan.                                                                | `updateToken(30)` before every request, re-login when the refresh token expired.                                                                                                   |
| The `node-client` public client allowed the resource owner password grant.                                                                                      | `directAccessGrantsEnabled: false` (the grant is removed in OAuth 2.1).                                                                                                            |
| No brute-force protection on the realm.                                                                                                                         | `bruteForceProtected: true`, lock after 10 failures.                                                                                                                               |

## 3. API hardening

| Problem (1.x)                                                                                                                    | Fix (2.0)                                                                         |
| -------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `cors()` allowed every origin.                                                                                                   | Allow-list (`CORS_ORIGINS`), restricted methods and headers.                      |
| No security headers, `X-Powered-By: Express`.                                                                                    | Helmet, `x-powered-by` disabled.                                                  |
| No rate limiting.                                                                                                                | `express-rate-limit` on `/api` (100 req/min/IP by default).                       |
| No body size limit beyond the default, `urlencoded` parser enabled without need.                                                 | JSON only, 10 kB limit.                                                           |
| `res.json({ error })` returned raw exceptions to the client.                                                                     | Central error handler; 5xx details are logged, the client gets a generic message. |
| `DELETE /remove-item/abc`: `"abc" < 0` and `"abc" >= length` are both false, then `splice("abc", 1)` removed **the first item**. | Index validated as an integer in range (400 otherwise).                           |
| Items were not validated (any JSON type, any size): documents could grow until the 16 MB limit.                                  | Trimmed string, 1–200 characters, at most 500 items per list.                     |
| Read-modify-write (`findOne` + `save`) lost concurrent updates.                                                                  | Atomic updates.                                                                   |
| No NoSQL-injection protection.                                                                                                   | `mongoose.set('sanitizeFilter', true)`, values validated with zod.                |
| Authorization headers would be logged by a request logger.                                                                       | pino redacts `authorization` and `cookie`.                                        |

## 4. Infrastructure

| Problem (1.x)                                                                                                                                     | Fix (2.0)                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Passwords committed in `keycloak-postgres.yml` (`password`, `Pa55w0rd`).                                                                          | `.env` (git-ignored) with `${VAR:?}` guards. **Rotate these passwords if they were reused anywhere.**                                      |
| MongoDB without authentication, published on `0.0.0.0:27017`.                                                                                     | Root + least-privilege `readWrite` user, port bound to `127.0.0.1`.                                                                        |
| `mongo-express` published on `0.0.0.0:8084` without credentials (image on Node 18, default session secret).                                       | Removed; use `docker compose exec mongodb mongosh` instead.                                                                                |
| Every service published on all interfaces.                                                                                                        | Bound to `127.0.0.1`; databases on internal networks.                                                                                      |
| `node` / `react` containers ran `tail -F anything` with the source mounted; the `dockerfile` used `FROM node` (unpinned, root, dev dependencies). | Multi-stage images, pinned major versions, non-root, read-only filesystem for the API, `cap_drop: ALL`, `no-new-privileges`, healthchecks. |
| Unpinned images (`postgres`, `mongo`, `node`) and the unmaintained `keycloak:legacy`.                                                             | Pinned major versions, Keycloak 26.8.                                                                                                      |
| The SPA was only served by the Vite dev server.                                                                                                   | nginx with CSP, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors 'none'`.                                              |

## Reporting a vulnerability

Please open a private security advisory on the GitHub repository rather than a public issue.
