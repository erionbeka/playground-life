# syntax=docker/dockerfile:1.7

# Build dependencies once; vendor/ is required by the repository's npm overrides.
FROM node:22-bookworm-slim AS dependencies
WORKDIR /app
COPY package*.json ./
COPY vendor ./vendor
RUN npm ci

FROM dependencies AS build
ARG VITE_API_URL=
ENV VITE_API_URL=${VITE_API_URL}
COPY . .
RUN npm run build

# API runtime: TypeScript is executed by the production tsx dependency.
FROM node:22-bookworm-slim AS api
ENV NODE_ENV=production PORT=4000
WORKDIR /app
COPY package*.json ./
COPY vendor ./vendor
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/server ./server
COPY --from=build /app/src ./src
COPY --from=build /app/public ./public
USER 1000:1000
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["./node_modules/.bin/tsx", "server/index.ts"]

# Web runtime: static Vite build served by unprivileged nginx on port 8080.
FROM nginx:1.27-alpine AS web
RUN rm -f /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /var/www/html
COPY deploy/nginx.container.conf /etc/nginx/conf.d/default.conf
COPY deploy/security-headers.conf /etc/nginx/snippets/security-headers.conf
USER 101:101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/health || exit 1
