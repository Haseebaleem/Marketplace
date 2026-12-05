# syntax=docker/dockerfile:1
# Build from the repository root:  docker build -f backend/Dockerfile .

# ── build: install everything, compile shared + backend ─────────────────────
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --workspace=shared --workspace=backend --include-workspace-root --ignore-scripts

COPY shared shared
COPY backend backend
RUN npm run build --workspace=shared \
 && npx --workspace=backend prisma generate \
 && npm run build --workspace=backend

# ── migrate: one-off job image (has the Prisma CLI) ─────────────────────────
#   docker compose run --rm migrate
FROM build AS migrate
WORKDIR /app/backend
ENV NODE_ENV=production
CMD ["sh", "-c", "npx prisma migrate deploy && npx tsx prisma/seed.ts --base"]

# ── runtime: production dependencies + compiled output only ─────────────────
FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --workspace=shared --workspace=backend --omit=dev --ignore-scripts \
 && npm cache clean --force

COPY --from=build /app/shared/dist shared/dist
COPY --from=build /app/backend/dist backend/dist
RUN mkdir -p backend/uploads && chown -R node:node backend/uploads

USER node
WORKDIR /app/backend
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/server.js"]
