# ===== Stage 1: Build =====
FROM node:20-alpine AS builder

WORKDIR /app

# Copiar package.json e package-lock.json primeiro (cache de layer)
COPY package*.json ./

# Instalar TODAS as deps (inclusive dev) para build TypeScript
RUN npm ci

# Copiar código
COPY tsconfig.json tsconfig.scripts.json ./
COPY src ./src
COPY scripts ./scripts
COPY drizzle.config.ts ./

# Build TypeScript → dist/ (app) e dist/scripts/ (scripts de migration standalone,
# fora do rootDir do tsconfig principal — ver tsconfig.scripts.json)
RUN npm run build && npm run build:scripts

# Limpar node_modules e reinstalar só prod deps
RUN rm -rf node_modules && npm ci --omit=dev && npm cache clean --force


# ===== Stage 2: Runtime =====
FROM node:20-alpine AS runtime

# Instalar dumb-init (gestão correta de sinais SIGTERM)
RUN apk add --no-cache dumb-init curl

WORKDIR /app

# Criar user non-root
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodeapp -u 1001 -G nodejs

# Copiar artefactos do builder (dist/ inclui dist/scripts/migrate.js e
# dist/scripts/apply-raw-migrations.js, usados pelo serviço "migrate" do compose)
COPY --from=builder --chown=nodeapp:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nodeapp:nodejs /app/dist ./dist
COPY --from=builder --chown=nodeapp:nodejs /app/src/persistence/migrations ./src/persistence/migrations
COPY --chown=nodeapp:nodejs package*.json ./

USER nodeapp

# Porta que o serviço expõe internamente
EXPOSE 3000

# Healthcheck: se /health não responder 200 em 5s durante 3 tentativas, container fica "unhealthy"
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD curl -fsS http://localhost:3000/health || exit 1

# Usar dumb-init para SIGTERM propagar corretamente ao Node
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/index.js"]
