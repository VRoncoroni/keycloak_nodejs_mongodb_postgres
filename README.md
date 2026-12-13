# Keycloak · Node.js · MongoDB · PostgreSQL

[![CI](https://github.com/VRoncoroni/keycloak_nodejs_mongodb_postgres/actions/workflows/ci.yml/badge.svg)](https://github.com/VRoncoroni/keycloak_nodejs_mongodb_postgres/actions/workflows/ci.yml)

A small full-stack reference application showing how to secure a **React** single page
application and a **Node.js (Express)** REST API with **Keycloak** (OpenID Connect).

Each user owns a personal list of items stored in **MongoDB**. Keycloak stores its own data in
**PostgreSQL**.

```mermaid
flowchart LR
  Browser["React SPA<br/>:4000"] -- "1. login (Authorization Code + PKCE)" --> KC["Keycloak<br/>:8080"]
  Browser -- "2. REST calls + Bearer access token" --> API["Express API<br/>:3000"]
  API -- "3. verify JWT signature (JWKS, cached)" --> KC
  API --> Mongo[(MongoDB)]
  KC --> PG[(PostgreSQL)]
```

## Table of contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Local development (without Docker)](#local-development-without-docker)
- [Configuration](#configuration)
- [API reference](#api-reference)
- [Testing](#testing)
- [Continuous integration](#continuous-integration)
- [Project structure](#project-structure)
- [Going to production](#going-to-production)
- [Documentation](#documentation)

## Features

- Login, registration and logout handled by Keycloak, using the **Authorization Code flow with
  PKCE** (no client secret in the browser).
- Stateless API: every request carries a JWT access token verified against the realm public keys
  (issuer, signature, expiry and authorized party are checked).
- Automatic token refresh in the SPA before each API call.
- Per-user item list with atomic MongoDB updates (safe under concurrent requests).
- Hardened defaults: security headers (Helmet, CSP), restricted CORS, rate limiting, input
  validation, request size limit, non-root containers, services bound to `localhost`.
- Unit, integration and end-to-end tests, run by GitHub Actions on every push.

## Tech stack

| Layer          | Technology                                                             |
| -------------- | ---------------------------------------------------------------------- |
| Frontend       | React 19, TypeScript 6, Vite 8, keycloak-js 26, axios                  |
| API            | Node.js 26 (≥ 22.22), Express 5, Mongoose 9, jose, zod, pino           |
| Identity       | Keycloak 26.8 backed by PostgreSQL 18                                  |
| Database       | MongoDB 8                                                              |
| Tooling        | ESLint 10 (flat config), Prettier, Vitest, Testing Library, Playwright |
| Infrastructure | Docker Compose, nginx (unprivileged) to serve the SPA                  |

## Getting started

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/) with Docker Compose v2 (`docker compose`)
- Free local ports: `3000` (API), `4000` (frontend), `8080` (Keycloak), `27017` (MongoDB)
- Optional, for local development: [Node.js](https://nodejs.org/) 22.22+ (26 recommended, see
  `.nvmrc`)

### 1. Configure the environment

```bash
git clone <this repository>
cd keycloak_nodejs_mongodb_postgres
cp .env.example .env
```

Edit `.env` and **change every password**. The file is git-ignored.

> MongoDB credentials are inserted in a connection string: avoid characters such as `@ : / ? #`
> in `MONGO_APP_PASSWORD` (or URL-encode them).

### 2. Start the stack

```bash
docker compose up -d --build --wait
```

The first start takes about a minute: Keycloak imports the `MyRealm` realm from
[`keycloak/realm-export.json`](keycloak/realm-export.json) and MongoDB creates the API user.

| Service          | URL                                          | Notes                                    |
| ---------------- | -------------------------------------------- | ---------------------------------------- |
| Frontend         | http://localhost:4000                        | React application                        |
| API              | http://localhost:3000                        | `GET /health`, `GET /ready`              |
| Keycloak (admin) | http://localhost:8080/admin                  | `KC_BOOTSTRAP_ADMIN_*` from `.env`       |
| Keycloak (realm) | http://localhost:8080/realms/MyRealm/account | Account console of the application realm |

### 3. Use the application

1. Open http://localhost:4000: you are redirected to the Keycloak login page.
2. Click **Register** to create a user (self-registration is enabled in the realm), or create one
   in the admin console (_MyRealm → Users → Add user_, then set a password in _Credentials_).
3. Back in the application, click **New user: create my list**, then add and remove items.

### 4. Stop

```bash
docker compose down        # keeps the data volumes
docker compose down -v     # also deletes Keycloak and MongoDB data
```

## Local development (without Docker)

Run the infrastructure in Docker and the Node.js projects on your machine, with hot reload:

```bash
# Infrastructure only
docker compose up -d --wait postgres keycloak mongodb

# API (http://localhost:3000)
cd backend
cp .env.example .env      # adjust MONGODB_URI if you changed the MongoDB credentials
npm install
npm run dev

# Frontend (http://localhost:4000), in another terminal
cd frontend
cp .env.example .env
npm install
npm run dev
```

The frontend dev server must run on port `4000`: it is the redirect URI registered for the
`node-client` Keycloak client.

### Useful scripts

Available in both `backend/` and `frontend/`:

| Script                 | Description                                |
| ---------------------- | ------------------------------------------ |
| `npm run dev`          | Start with hot reload                      |
| `npm test`             | Run the tests once (`test:watch` to watch) |
| `npm run lint`         | ESLint, warnings are errors                |
| `npm run format`       | Format the code with Prettier              |
| `npm run format:check` | Check formatting (used by the CI)          |

Frontend only: `npm run typecheck`, `npm run build`, `npm run preview`.

## Configuration

### Docker Compose (`.env`)

See [`.env.example`](.env.example). The main variables are:

| Variable                                                      | Description                                             |
| ------------------------------------------------------------- | ------------------------------------------------------- |
| `POSTGRES_*`                                                  | Keycloak database                                       |
| `KC_BOOTSTRAP_ADMIN_USERNAME` / `KC_BOOTSTRAP_ADMIN_PASSWORD` | Temporary Keycloak administrator created on first start |
| `KEYCLOAK_PUBLIC_URL`                                         | Keycloak URL as seen by the browser (token issuer)      |
| `KEYCLOAK_REALM` / `KEYCLOAK_CLIENT_ID`                       | Realm and OIDC client used by the application           |
| `MONGO_ROOT_*`                                                | MongoDB administrator                                   |
| `MONGO_APP_*`                                                 | Least-privilege MongoDB user used by the API            |
| `API_PUBLIC_URL` / `FRONTEND_PUBLIC_URL`                      | Public URLs (frontend build, CORS, CSP)                 |

### API (`backend/.env`)

All variables are validated at startup; the API refuses to start with an explicit message when one
is invalid. See [`backend/.env.example`](backend/.env.example).

| Variable               | Default                                  | Description                                  |
| ---------------------- | ---------------------------------------- | -------------------------------------------- |
| `PORT`                 | `3000`                                   | HTTP port                                    |
| `LOG_LEVEL`            | `info`                                   | pino log level (`silent` to disable)         |
| `MONGODB_URI`          | `mongodb://localhost:27017/items`        | MongoDB connection string                    |
| `KEYCLOAK_ISSUER`      | `http://localhost:8080/realms/MyRealm`   | Expected `iss` claim                         |
| `KEYCLOAK_JWKS_URI`    | `<issuer>/protocol/openid-connect/certs` | Where to download the realm public keys      |
| `KEYCLOAK_CLIENT_ID`   | `node-client`                            | Expected `azp` claim                         |
| `CORS_ORIGINS`         | `http://localhost:4000`                  | Comma-separated list of allowed origins      |
| `RATE_LIMIT_WINDOW_MS` | `60000`                                  | Rate limiting window                         |
| `RATE_LIMIT_MAX`       | `100`                                    | Requests allowed per IP and window on `/api` |
| `TRUST_PROXY`          | `false`                                  | Set to `true` behind a reverse proxy         |

### Frontend (`frontend/.env`)

Inlined at **build time** by Vite (Docker build arguments in Compose):

| Variable                  | Default                 |
| ------------------------- | ----------------------- |
| `VITE_API_URL`            | `http://localhost:3000` |
| `VITE_KEYCLOAK_URL`       | `http://localhost:8080` |
| `VITE_KEYCLOAK_REALM`     | `MyRealm`               |
| `VITE_KEYCLOAK_CLIENT_ID` | `node-client`           |

## API reference

All `/api` routes require an `Authorization: Bearer <access token>` header issued by Keycloak to
the `node-client` client. Responses are JSON; errors have the shape `{ "message": "..." }`.

| Method   | Path                   | Description                                      | Success                       | Errors                     |
| -------- | ---------------------- | ------------------------------------------------ | ----------------------------- | -------------------------- |
| `GET`    | `/`                    | Public route                                     | `200`                         |                            |
| `GET`    | `/health`              | Liveness probe                                   | `200`                         |                            |
| `GET`    | `/ready`               | Readiness probe (MongoDB connected)              | `200`                         | `503`                      |
| `PUT`    | `/api/me`              | Create the list of the current user (idempotent) | `201` created, `200` existing | `401`                      |
| `GET`    | `/api/me/items`        | Get the items                                    | `200`                         | `401`, `404`               |
| `POST`   | `/api/me/items`        | Add an item, body `{ "item": "milk" }`           | `201`                         | `400`, `401`, `404`, `409` |
| `DELETE` | `/api/me/items/:index` | Remove the item at `index` (0-based)             | `200`                         | `400`, `401`, `404`        |

Successful list responses return the whole list: `{ "message": "Item added", "items": ["milk"] }`.
Items are trimmed strings of 1 to 200 characters; a list holds at most 500 items.

Example with a token obtained in the browser (`keycloak.token`):

```bash
curl -H "Authorization: Bearer $TOKEN" http://localhost:3000/api/me/items
```

## Testing

| Suite                  | Location                     | Command                   | Requirements                                                                          |
| ---------------------- | ---------------------------- | ------------------------- | ------------------------------------------------------------------------------------- |
| API unit + integration | `backend/test`               | `cd backend && npm test`  | A MongoDB reachable at `MONGODB_URI` (default `mongodb://localhost:27017/items-test`) |
| Frontend components    | `frontend/src/**/*.test.tsx` | `cd frontend && npm test` | None (jsdom)                                                                          |
| End-to-end             | `e2e/tests`                  | `cd e2e && npm test`      | The full stack running (`docker compose up -d --wait`)                                |

The API tests sign their own tokens with a throw-away key pair, so they do not need Keycloak.
For a disposable MongoDB: `docker run -d --rm -p 127.0.0.1:27017:27017 mongo:8`.

The end-to-end tests create a user through the Keycloak admin API, log in through the real login
page with Playwright, manage a list and log out:

```bash
cd e2e
npm install
npx playwright install chromium
npm test
```

## Continuous integration

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every push and pull request:

- **Backend** (Node 22, 24, 26): lint, format check, tests against a MongoDB service container.
- **Frontend** (Node 22, 24, 26): lint, format check, type check, tests, production build.
- **Dependency audit**: `npm audit` on every project, fails on moderate or higher vulnerabilities.
- **End-to-end**: builds the images, starts the whole stack with Docker Compose and runs the
  Playwright suite. Reports and container logs are uploaded on failure.

[Dependabot](.github/dependabot.yml) opens weekly update PRs for npm packages, Docker images and
GitHub Actions.

## Project structure

```
.
├── backend/                 Express API
│   ├── src/
│   │   ├── app.js           Express app factory (middlewares, routes)
│   │   ├── server.js        Entry point: config, DB connection, graceful shutdown
│   │   ├── config.js        Environment variables validation (zod)
│   │   ├── db.js            MongoDB connection
│   │   ├── logger.js        pino logger
│   │   ├── errors.js        HttpError
│   │   ├── middlewares/     auth (JWT verification), error handler
│   │   ├── models/          Mongoose models
│   │   └── routes/          Route handlers
│   ├── test/                Vitest + Supertest
│   └── Dockerfile
├── frontend/                React SPA
│   ├── src/
│   │   ├── api/             axios client (token injection) and API calls
│   │   ├── auth/            Keycloak adapter
│   │   ├── components/      UI components (+ tests)
│   │   ├── hooks/           useItems state management
│   │   └── main.tsx         Bootstraps Keycloak, then renders React
│   ├── nginx/               nginx configuration (SPA routing, security headers)
│   └── Dockerfile
├── e2e/                     Playwright end-to-end tests
├── keycloak/                Realm export imported at startup
├── mongodb/                 MongoDB initialisation script (API user)
├── docs/                    Detailed documentation and change log
├── docker-compose.yml
└── .env.example
```

## Going to production

This repository targets local development. Before deploying:

- Run Keycloak with `start` (not `start-dev`), behind TLS, with a real hostname
  (`KC_HOSTNAME`), and set `sslRequired` to `all` on the realm.
- Serve the API and the SPA over HTTPS, set `TRUST_PROXY=true` behind a reverse proxy and update
  `CORS_ORIGINS`, the Keycloak client redirect URIs and web origins.
- Use secrets management instead of `.env`, enable TLS for MongoDB, back up both databases.
- Review the realm: self-registration, password policy, email verification, token lifetimes.

## Documentation

See the [`docs/`](docs/README.md) folder:

- [Change log of the 2.0 modernisation](docs/CHANGELOG.md)
- [Security fixes](docs/security.md)
- [Dependency upgrades and breaking changes](docs/upgrades.md)
- [Migration guide from 1.x](docs/migration-guide.md)
- [Architecture and authentication flow](docs/architecture.md)
