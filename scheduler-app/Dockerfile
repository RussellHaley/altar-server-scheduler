# syntax=docker/dockerfile:1.7

ARG APT_CHECK_DATE=true
ARG APP_VERSION=development
ARG APP_REVISION

FROM node:22.24.0-trixie-slim@sha256:8aab0e10f343ab58893adc2250a47ec2bd1d3bf0d255e2d971a3045abbaea4e1 AS base
ARG APT_CHECK_DATE
WORKDIR /app
RUN if [ "$APT_CHECK_DATE" = "false" ]; then apt-get -o Acquire::Check-Date=false update; else apt-get update; fi \
  && apt-get upgrade -y \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

FROM node:22.24.0-trixie-slim@sha256:8aab0e10f343ab58893adc2250a47ec2bd1d3bf0d255e2d971a3045abbaea4e1 AS patched-base
ARG APT_CHECK_DATE
WORKDIR /app
RUN if [ "$APT_CHECK_DATE" = "false" ]; then apt-get -o Acquire::Check-Date=false update; else apt-get update; fi \
  && apt-get upgrade -y \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

FROM base AS dependencies
COPY package*.json ./
RUN --mount=type=cache,id=sjhn-scheduler-npm,target=/root/.npm,sharing=locked \
  npm ci --prefer-offline

FROM dependencies AS development
COPY . .
ENV NODE_ENV=development
ENV NEXT_TELEMETRY_DISABLED=1
EXPOSE 3000
CMD ["sh", "-c", "npm run db:generate && npm run db:deploy && exec npm run dev -- --hostname 0.0.0.0"]

FROM dependencies AS builder
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM patched-base AS runner
ARG APP_VERSION
ARG APP_REVISION
ENV NODE_ENV=production
ENV APP_VERSION=${APP_VERSION}
ENV APP_REVISION=${APP_REVISION}
ENV NEXT_TELEMETRY_DISABLED=1
RUN rm -rf /usr/local/lib/node_modules/npm \
  && rm -f /usr/local/bin/npm /usr/local/bin/npx
RUN useradd --create-home --uid 1001 appuser
COPY --from=builder --chown=appuser:appuser /app/.next/standalone ./
COPY --from=builder --chown=appuser:appuser /app/.next/static ./.next/static
COPY --from=builder --chown=appuser:appuser /app/public ./public
COPY --from=builder --chown=appuser:appuser /app/node_modules ./node_modules
COPY --from=builder --chown=appuser:appuser /app/package.json ./package.json
COPY --from=builder --chown=appuser:appuser /app/prisma.config.ts /app/tsconfig.json ./
COPY --from=builder --chown=appuser:appuser /app/prisma ./prisma
COPY --from=builder --chown=appuser:appuser /app/scripts ./scripts
COPY --from=builder --chown=appuser:appuser /app/src/lib ./src/lib
COPY --chown=appuser:appuser docker-entrypoint.sh ./docker-entrypoint.sh
USER appuser
EXPOSE 3000
CMD ["sh", "./docker-entrypoint.sh"]
