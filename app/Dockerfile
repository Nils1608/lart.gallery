# Produktions-Image für lart.gallery (Payload 3 + Next.js, standalone).
# Gebaut von GitHub Actions, auf dem Server nur gestartet.
FROM node:22.23.5-alpine AS base
RUN apk add --no-cache libc6-compat
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml ./
RUN corepack enable pnpm && pnpm install --frozen-lockfile

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1 NODE_ENV=production
RUN corepack enable pnpm && pnpm build

FROM base AS runner
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# Lokale Ablage, falls (noch) kein S3-Speicher angegeben ist
RUN mkdir -p media documents && chown nextjs:nodejs media documents
USER nextjs
EXPOSE 3000
# Offene Datenbank-Migrationen laufen beim Start automatisch (prodMigrations).
CMD ["node", "server.js"]
