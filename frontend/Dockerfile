# syntax=docker/dockerfile:1
# Build from the repository root:  docker build -f frontend/Dockerfile .
# NEXT_PUBLIC_* values are baked into the bundle at build time.

FROM node:22-bookworm-slim AS build
WORKDIR /app
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_BACKEND_URL
ARG NEXT_PUBLIC_SUPPORT_EMAIL
ARG NEXT_PUBLIC_COMPANY_NAME
ARG NEXT_PUBLIC_COMPANY_ADDRESS
ARG NEXT_PUBLIC_CR_NUMBER
ARG NEXT_PUBLIC_VAT_NUMBER
ARG NEXT_PUBLIC_ECOMMERCE_AUTH_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_BACKEND_URL=$NEXT_PUBLIC_BACKEND_URL \
    NEXT_PUBLIC_SUPPORT_EMAIL=$NEXT_PUBLIC_SUPPORT_EMAIL \
    NEXT_PUBLIC_COMPANY_NAME=$NEXT_PUBLIC_COMPANY_NAME \
    NEXT_PUBLIC_COMPANY_ADDRESS=$NEXT_PUBLIC_COMPANY_ADDRESS \
    NEXT_PUBLIC_CR_NUMBER=$NEXT_PUBLIC_CR_NUMBER \
    NEXT_PUBLIC_VAT_NUMBER=$NEXT_PUBLIC_VAT_NUMBER \
    NEXT_PUBLIC_ECOMMERCE_AUTH_URL=$NEXT_PUBLIC_ECOMMERCE_AUTH_URL \
    NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --workspace=shared --workspace=frontend --include-workspace-root --ignore-scripts

COPY shared shared
COPY frontend frontend
RUN npm run build --workspace=shared && npm run build --workspace=frontend

# ── runtime: Next.js standalone server, no node_modules install needed ─────
FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build --chown=node:node /app/frontend/.next/standalone ./
COPY --from=build --chown=node:node /app/frontend/.next/static ./frontend/.next/static
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/robots.txt').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "frontend/server.js"]
