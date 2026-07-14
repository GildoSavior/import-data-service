#!/usr/bin/env bash
set -euo pipefail

# ===== Configuração =====
COMPOSE_FILE="docker-compose.prod.yml"
API_HEALTH_URL="http://127.0.0.1:3000/health"
HEALTH_TIMEOUT=60 # segundos

# Cores para output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

info()  { echo -e "${GREEN}[deploy]${NC} $*"; }
warn()  { echo -e "${YELLOW}[deploy]${NC} $*"; }
error() { echo -e "${RED}[deploy]${NC} $*"; }

info "Starting deploy at $(date -Iseconds)"

# ===== Guardar imagem atual para rollback =====
CURRENT_IMAGE=$(docker inspect ids-api --format '{{.Config.Image}}' 2>/dev/null || echo "")
if [ -n "$CURRENT_IMAGE" ]; then
    info "Current image (for rollback if needed): $CURRENT_IMAGE"
fi

# ===== Pull da nova imagem =====
info "Pulling new image..."
docker-compose -f "$COMPOSE_FILE" pull api migrate

# ===== Correr migrations primeiro =====
info "Running migrations..."
docker-compose -f "$COMPOSE_FILE" up -d postgres redis
sleep 5 # dá tempo ao Postgres para ficar healthy
docker-compose -f "$COMPOSE_FILE" run --rm migrate || {
    error "Migrations failed! Aborting deploy."
    exit 1
}

# ===== Restart do serviço API =====
info "Restarting API service..."
docker-compose -f "$COMPOSE_FILE" up -d api

# ===== Aguardar healthcheck =====
info "Waiting for API to be healthy (timeout: ${HEALTH_TIMEOUT}s)..."
elapsed=0
while [ $elapsed -lt $HEALTH_TIMEOUT ]; do
    if curl -fsS "$API_HEALTH_URL" > /dev/null 2>&1; then
        info "API is healthy ✓"
        break
    fi
    sleep 2
    elapsed=$((elapsed + 2))
done

if [ $elapsed -ge $HEALTH_TIMEOUT ]; then
    error "API failed healthcheck after ${HEALTH_TIMEOUT}s. Attempting rollback..."
    if [ -n "$CURRENT_IMAGE" ]; then
        warn "Rolling back to $CURRENT_IMAGE"
        # Substituir a linha IMAGE no .env.prod pelo valor antigo
        sed -i "s|^IMAGE=.*|IMAGE=$CURRENT_IMAGE|" .env.prod
        docker-compose -f "$COMPOSE_FILE" up -d api
        error "Rollback complete. Deploy failed."
    else
        error "No previous image to rollback to."
    fi
    exit 1
fi

# ===== Testar endpoint /ready =====
info "Testing /ready endpoint..."
if curl -fsS "http://127.0.0.1:3000/ready" > /dev/null 2>&1; then
    info "Ready endpoint OK ✓"
else
    warn "Ready endpoint returned non-200 (Postgres/Redis check failed?)"
fi

# ===== Cleanup de imagens antigas =====
info "Pruning old Docker images..."
docker image prune -f --filter "until=168h" > /dev/null 2>&1 || true

info "Deploy completed successfully at $(date -Iseconds) 🚀"
