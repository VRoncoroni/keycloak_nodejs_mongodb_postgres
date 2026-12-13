# syntax=docker/dockerfile:1

# ---- Build the static bundle ----
FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
# Vite inlines VITE_* variables at build time.
ARG VITE_API_URL=http://localhost:3000
ARG VITE_KEYCLOAK_URL=http://localhost:8080
ARG VITE_KEYCLOAK_REALM=MyRealm
ARG VITE_KEYCLOAK_CLIENT_ID=node-client
ENV VITE_API_URL=$VITE_API_URL \
    VITE_KEYCLOAK_URL=$VITE_KEYCLOAK_URL \
    VITE_KEYCLOAK_REALM=$VITE_KEYCLOAK_REALM \
    VITE_KEYCLOAK_CLIENT_ID=$VITE_KEYCLOAK_CLIENT_ID
RUN npm run build

# ---- Serve it with an unprivileged nginx ----
FROM nginxinc/nginx-unprivileged:stable-alpine AS runtime
ARG VITE_API_URL=http://localhost:3000
ARG VITE_KEYCLOAK_URL=http://localhost:8080
# Used by the Content-Security-Policy (see nginx/default.conf.template).
ENV API_URL=$VITE_API_URL \
    KEYCLOAK_URL=$VITE_KEYCLOAK_URL \
    NGINX_ENVSUBST_FILTER=^(API_URL|KEYCLOAK_URL)$
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY nginx/security-headers.conf.template /etc/nginx/templates/security-headers.conf.inc.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/health > /dev/null || exit 1
