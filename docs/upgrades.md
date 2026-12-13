# Dependency upgrades and breaking changes

Every major upgrade comes with breaking changes. This page lists, for each component, the
breaking changes that affect this project and how they were handled.

## Versions

### Infrastructure

| Component  | 1.x                                                | 2.0                                         |
| ---------- | -------------------------------------------------- | ------------------------------------------- |
| Keycloak   | `quay.io/keycloak/keycloak:legacy` (WildFly, ≤ 16) | `keycloak/keycloak:26.8` (Quarkus)          |
| PostgreSQL | `postgres` (unpinned)                              | `postgres:18-alpine`                        |
| MongoDB    | `mongo` (unpinned)                                 | `mongo:8`                                   |
| Node.js    | `node` (unpinned)                                  | `node:26-alpine` (LTS), engines `>=22.22`   |
| Web server | Vite dev server                                    | `nginxinc/nginx-unprivileged:stable-alpine` |

### Backend

| Package                                          | 1.x    | 2.0                 | Note                    |
| ------------------------------------------------ | ------ | ------------------- | ----------------------- |
| express                                          | 4.18.2 | 5.3                 |                         |
| mongoose                                         | 8.0.3  | 9.13                |                         |
| cors                                             | 2.8.5  | 2.8.6               |                         |
| keycloak-connect                                 | 23.0.1 | —                   | Replaced by `jose` 6    |
| express-session                                  | 1.17.3 | —                   | Removed (stateless API) |
| helmet, express-rate-limit, pino, pino-http, zod | —      | 9 / 8 / 10 / 11 / 4 | Added                   |
| vitest, supertest, eslint, prettier              | —      | 5 / 7 / 10 / 3      | Added (dev)             |

### Frontend

| Package                     | 1.x    | 2.0                      |
| --------------------------- | ------ | ------------------------ |
| react, react-dom            | 18.2.0 | 19.3                     |
| keycloak-js                 | 23.0.1 | 26.2                     |
| axios                       | 1.6.2  | 1.22                     |
| react-icons                 | 4.12.0 | 5.7                      |
| react-toastify              | 9.1.3  | 11.2                     |
| react-loader-spinner        | 6.1.0  | removed                  |
| vite                        | 5.0.8  | 8.4                      |
| @vitejs/plugin-react        | 4.2.1  | 6.3                      |
| typescript                  | 5.3.3  | 6.0                      |
| eslint                      | 8.55.0 | 10.17                    |
| @typescript-eslint/*        | 6.14.0 | `typescript-eslint` 8.75 |
| eslint-plugin-react-hooks   | 4.6.0  | 7.1                      |
| eslint-plugin-react-refresh | 0.4.5  | 0.5                      |

## Breaking changes handled

### Keycloak legacy (WildFly) → 26 (Quarkus)

| Breaking change                                                                           | Handling                                                                                                                                                 |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The `/auth` context path was removed (Keycloak 17).                                       | URLs are now `http://localhost:8080/realms/MyRealm` (frontend config, API issuer).                                                                       |
| `DB_VENDOR`, `DB_ADDR`, `DB_USER`... are ignored.                                         | `KC_DB`, `KC_DB_URL`, `KC_DB_USERNAME`, `KC_DB_PASSWORD`.                                                                                                |
| `KEYCLOAK_USER` / `KEYCLOAK_PASSWORD` removed; `KEYCLOAK_ADMIN*` deprecated in 26.        | `KC_BOOTSTRAP_ADMIN_USERNAME` / `KC_BOOTSTRAP_ADMIN_PASSWORD`.                                                                                           |
| The container needs an explicit command.                                                  | `start-dev --import-realm`; the realm is mounted in `/opt/keycloak/data/import`.                                                                         |
| The issuer depends on the request hostname unless a hostname is configured (hostname v2). | `KC_HOSTNAME=http://localhost:8080` (fixed issuer) and `KC_HOSTNAME_BACKCHANNEL_DYNAMIC=true` so that the API can use `http://keycloak:8080` internally. |
| Health endpoints moved to the management port `9000` and are disabled by default.         | `KC_HEALTH_ENABLED=true`; the healthcheck queries `:9000/health/ready` (the image has no curl).                                                          |
| Realm exported from Keycloak 19.                                                          | Imported and migrated automatically by Keycloak 26; verified by the end-to-end tests.                                                                    |

### keycloak-js 23 → 26

| Breaking change                                                          | Handling                                                 |
| ------------------------------------------------------------------------ | -------------------------------------------------------- |
| `url` must not contain `/auth` any more.                                 | `VITE_KEYCLOAK_URL=http://localhost:8080`.               |
| `init()` throws if called twice (React `StrictMode` runs effects twice). | `init()` is called once in `main.tsx`, before rendering. |
| The login status iframe needs third-party cookies, blocked by browsers.  | `checkLoginIframe: false`.                               |
| The adapter is now released independently from the server (26.x).        | Kept in the 26 range, compatible with server 26.         |

### Express 4 → 5

| Breaking change                                                                                        | Handling                                                                                         |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| `path-to-regexp` 8: the `*` wildcard is invalid (`app.options('*')`, `app.use('*')` crash at startup). | Removed: `cors()` already answers preflight requests; the 404 handler is a path-less middleware. |
| `req.body` is `undefined` when no body parser matched.                                                 | `req.body ?? {}` before validation.                                                              |
| Rejected promises from async handlers are forwarded to the error handler.                              | Handlers simply `throw` an `HttpError`; no more try/catch per route.                             |
| `req.query` is read-only, `res.status()` only accepts integers 100–999.                                | Not used / always integers.                                                                      |
| Node.js 18+ required.                                                                                  | Node 22.22+.                                                                                     |

### Mongoose 8 → 9 (MongoDB driver 7)

| Breaking change                                                                                       | Handling                                                 |
| ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `useNewUrlParser` / `useUnifiedTopology` were removed from the driver (unknown options are rejected). | Removed from `mongoose.connect()`.                       |
| Update pipelines (array as update) must be explicitly allowed.                                        | `updatePipeline: true` on the atomic removal.            |
| (Good practice) the driver-native `returnDocument: 'after'` is preferred to Mongoose's `new: true`.   | `returnDocument: 'after'`.                               |
| Node.js 20.19+ required.                                                                              | Node 22.22+.                                             |
| With `sanitizeFilter` (enabled for security), query operators in filters are neutralised.             | Server-side operators wrapped with `mongoose.trusted()`. |

### React 18 → 19

| Breaking change                                                                                                         | Handling                                                             |
| ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `ReactDOM.render` removed, new JSX transform required.                                                                  | Already `createRoot` and `react-jsx`.                                |
| Type changes: global `JSX` namespace removed, `useRef` requires an argument, `ReactElement` props default to `unknown`. | Components typed with plain props, `React.FC`/global `JSX` not used. |
| `react-loader-spinner` 6 does not support React 19.                                                                     | Replaced by an accessible CSS spinner.                               |

### react-toastify 9 → 11

| Breaking change                                                                          | Handling        |
| ---------------------------------------------------------------------------------------- | --------------- |
| CSS is injected automatically; `react-toastify/dist/ReactToastify.css` no longer exists. | Import removed. |

### Vite 5 → 8, @vitejs/plugin-react 4 → 6

| Breaking change                                                                        | Handling                                                              |
| -------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Node.js 20.19+ / 22.12+ required.                                                      | Node 22.22+.                                                          |
| Rolldown replaces Rollup/esbuild; default build target is `baseline-widely-available`. | Top-level `await` in `main.tsx` is supported by the default target.   |
| `server.host: 'localhost'` + port 3000 clashed with the API port.                      | Dev server on `4000` with `strictPort` (matches the Keycloak client). |

### TypeScript 5.3 → 6.0

| Breaking change                                                                | Handling                                                                                                                                      |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `types` defaults to `[]`: ambient types are no longer picked up automatically. | Explicit `types` (`vite/client`, `vitest/globals`, `@testing-library/jest-dom`, `node`).                                                      |
| Stricter defaults, deprecated options.                                         | Project references (`tsconfig.app.json`, `tsconfig.node.json`) as in the current Vite template; `verbatimModuleSyntax`, `erasableSyntaxOnly`. |
| TypeScript 7 (native port) is out, but `typescript-eslint` supports `<6.1`.    | Pinned to `~6.0` until `typescript-eslint` supports 7.                                                                                        |

### ESLint 8 → 10

| Breaking change                                                                          | Handling                                                                              |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `.eslintrc.*` is no longer supported (flat config only).                                 | `eslint.config.js` in each project, using `defineConfig` / `globalIgnores`.           |
| `--ext` CLI option removed.                                                              | `eslint .` with `files` globs.                                                        |
| `@typescript-eslint/parser` + `eslint-plugin` → unified `typescript-eslint`.             | `tseslint.configs.recommended`.                                                       |
| `eslint-plugin-react-hooks` 7 ships the React Compiler rules (`set-state-in-effect`...). | `useItems` refactored: no synchronous `setState` in effects, stale responses ignored. |

### PostgreSQL 16 → 18

| Breaking change                                                                                           | Handling                                                                 |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| The image stores data in `/var/lib/postgresql/18/docker` and expects the volume on `/var/lib/postgresql`. | Volume mounted on `/var/lib/postgresql`.                                 |
| Data directories of an older major version cannot be opened.                                              | New volume; see the [migration guide](migration-guide.md#keycloak-data). |

### MongoDB (unpinned) → 8

Authentication is now enabled; existing data in `./mongodb` must be migrated, see the
[migration guide](migration-guide.md#mongodb-data).
