# Migration guide: 1.x → 2.0

## Checklist

1. Pull the new version and create your environment file: `cp .env.example .env`, then set
   strong passwords.
2. Read [Keycloak data](#keycloak-data) and [MongoDB data](#mongodb-data) if you want to keep
   existing data. Otherwise just run `docker compose up -d --build --wait`.
3. Update any API client to the new routes ([API clients](#api-clients)).
4. Update scripts and bookmarks to the new paths and URLs ([Paths and URLs](#paths-and-urls)).
5. If the passwords that were committed in 1.x (`password`, `Pa55w0rd`) were reused elsewhere,
   rotate them.

## Paths and URLs

| 1.x                                      | 2.0                                                      |
| ---------------------------------------- | -------------------------------------------------------- |
| `nodejs/`                                | `backend/` (sources in `backend/src/`)                   |
| `react/react-front/`                     | `frontend/`                                              |
| `keycloak-postgres.yml`                  | `docker-compose.yml` (`docker compose ...` without `-f`) |
| `realm-export.json`                      | `keycloak/realm-export.json` (imported automatically)    |
| `dockerfile`                             | `backend/Dockerfile`, `frontend/Dockerfile`              |
| `nodejs/keycloak.json`                   | Environment variables (`KEYCLOAK_*`)                     |
| `http://localhost:8080/auth/...`         | `http://localhost:8080/...`                              |
| `http://localhost:8080/auth/admin`       | `http://localhost:8080/admin`                            |
| mongo-express on `http://localhost:8084` | `docker compose exec mongodb mongosh -u root -p`         |

In 1.x the `node` and `react` containers only ran `tail -F anything`: the applications had to be
started by hand inside them. In 2.0 `docker compose up` builds and starts everything.

## API clients

| 1.x                                                   | 2.0                                                    |
| ----------------------------------------------------- | ------------------------------------------------------ |
| `GET /get-items` → `{ userId, message, itemList }`    | `GET /api/me/items` → `{ message, items }`             |
| `POST /init-user` → `200`, then `500` on 2nd call     | `PUT /api/me` → `201`, then `200` (idempotent)         |
| `POST /add-item` with `{ "newitem": "milk" }` → `200` | `POST /api/me/items` with `{ "item": "milk" }` → `201` |
| `DELETE /remove-item/:index` → `200`                  | `DELETE /api/me/items/:index` → `200`                  |
| `GET /logout` (keycloak-connect)                      | Removed: log out through Keycloak from the SPA         |

- Mutations return the complete updated list in `items`: clients should replace their local copy
  instead of patching it.
- Responses no longer include `userId`, `data` (the raw MongoDB document) or `error`.
- New status codes: `400` (validation), `401` with `WWW-Authenticate: Bearer`, `404` when the list
  does not exist or the index is out of range, `409` when the list is full, `429` when rate
  limited.
- The token must have been issued to the `node-client` client (`azp` claim) by the configured
  realm.

## Keycloak data

The `legacy` image (WildFly) and Keycloak 26 (Quarkus) use different configuration, and PostgreSQL
18 uses a new on-disk layout and volume path, so the old `postgres_data` volume cannot be reused
as is.

**Recommended:** start from the realm export (the export commands below target the 1.x `legacy` image; they could not be exercised in the 2.0 CI, so check them against your installation). `keycloak/realm-export.json` contains the realm
configuration (clients, roles, flows) and is imported on the first start. Users are not part of
the export: recreate them, or export them from the old server first:

```bash
# On the 1.x stack (legacy image), export realm + users to a single file
docker compose -f keycloak-postgres.yml exec keycloak \
  /opt/jboss/keycloak/bin/standalone.sh \
  -Djboss.socket.binding.port-offset=100 \
  -Dkeycloak.migration.action=export \
  -Dkeycloak.migration.provider=singleFile \
  -Dkeycloak.migration.realmName=MyRealm \
  -Dkeycloak.migration.usersExportStrategy=REALM_FILE \
  -Dkeycloak.migration.file=/tmp/MyRealm.json
docker compose -f keycloak-postgres.yml cp keycloak:/tmp/MyRealm.json ./keycloak/realm-export.json
```

Stop the export once it logs `Export finished successfully`, then start the 2.0 stack: the file is
imported (and migrated to the current Keycloak model) on the first start. The import uses the
`IGNORE_EXISTING` strategy: a realm that already exists in the database is not overwritten.

**Alternative:** keep the database. Dump it with `pg_dump` from the old container, restore it in
the new PostgreSQL 18 container before starting Keycloak; Keycloak migrates the schema on
startup. Back up first.

Note: user IDs (`sub` claim) are preserved by a full export/import. If users are recreated
instead, they get new IDs and will not find their previous MongoDB lists.

## MongoDB data

1.x stored MongoDB files in the `./mongodb` directory of the repository, without authentication.
2.0 uses the `mongo_data` named volume, authentication, and the `items` database (1.x used
`node-app`).

```bash
# 1. Dump the old data (1.x stack running)
docker compose -f keycloak-postgres.yml exec mongodb \
  mongodump --db node-app --archive=/tmp/node-app.archive
docker compose -f keycloak-postgres.yml cp mongodb:/tmp/node-app.archive ./node-app.archive
docker compose -f keycloak-postgres.yml down

# 2. Start the 2.0 stack, then restore into the new database
docker compose up -d --wait mongodb
docker compose cp ./node-app.archive mongodb:/tmp/node-app.archive
docker compose exec mongodb sh -c 'mongorestore -u "$MONGO_INITDB_ROOT_USERNAME" \
  -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin \
  --archive=/tmp/node-app.archive --nsFrom="node-app.*" --nsTo="items.*"'
```

The `users` collection and its documents (`userId`, `itemList`) keep the same shape; 2.0 adds
`createdAt` / `updatedAt` on new writes. Delete the old `./mongodb` directory once the migration
is verified.

## Frontend configuration

Hard-coded URLs were replaced by build-time variables (`frontend/.env.example`):

```bash
VITE_API_URL=http://localhost:3000
VITE_KEYCLOAK_URL=http://localhost:8080   # no /auth suffix
VITE_KEYCLOAK_REALM=MyRealm
VITE_KEYCLOAK_CLIENT_ID=node-client
```

The dev server now listens on port `4000` (it was `3000` inside the container, mapped to `4000`).
