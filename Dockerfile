# syntax=docker/dockerfile:1
# One Dockerfile for both apps; pick one with --target (or `target:` in compose):
#   cms      Payload admin + API     → cms.r-vis.io
#   web      public site             → r-vis.io
#   cms-cli  full source + tooling   → migrations, Sanity import
FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat
ENV NEXT_TELEMETRY_DISABLED=1

# Install the whole workspace once (single hoisted node_modules).
FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/cms/package.json apps/cms/
COPY apps/web/package.json apps/web/
RUN npm ci

FROM deps AS source
COPY . .

# ---------- CMS ----------
FROM source AS cms-cli
WORKDIR /app/apps/cms

FROM source AS cms-build
RUN npm run build -w apps/cms

FROM base AS cms
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 MEDIA_DIR=/data/media
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs \
  && mkdir -p /data/media && chown nextjs:nodejs /data/media
COPY --from=cms-build --chown=nextjs:nodejs /app/apps/cms/.next/standalone ./
COPY --from=cms-build --chown=nextjs:nodejs /app/apps/cms/.next/static ./apps/cms/.next/static
USER nextjs
WORKDIR /app/apps/cms
EXPOSE 3000
# Pending migrations (apps/cms/src/migrations) run automatically on startup.
CMD ["node", "server.js"]

# ---------- Web ----------
FROM source AS web-build
ARG NEXT_PUBLIC_CLARITY_PROJECT_ID=
ENV NEXT_PUBLIC_CLARITY_PROJECT_ID=$NEXT_PUBLIC_CLARITY_PROJECT_ID
RUN npm run build -w apps/web

FROM base AS web
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
COPY --from=web-build --chown=nextjs:nodejs /app/apps/web/.next/standalone ./
COPY --from=web-build --chown=nextjs:nodejs /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=web-build --chown=nextjs:nodejs /app/apps/web/public ./apps/web/public
USER nextjs
WORKDIR /app/apps/web
EXPOSE 3000
CMD ["node", "server.js"]
