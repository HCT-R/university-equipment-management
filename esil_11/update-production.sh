#!/bin/bash

# Update Script для Equipment Management System
# Использование: ./update-production.sh

set -e

echo "🔄 Updating Equipment Management System..."

# Цвета для вывода  
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

log() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')] $1${NC}"
}

warn() {
    echo -e "${YELLOW}[$(date +'%Y-%m-%d %H:%M:%S')] WARNING: $1${NC}"
}

# 1. Backup current state
log "Creating backup..."
docker compose exec -T db pg_dump -U equipment_user equipment_db > "backup_$(date +%Y%m%d_%H%M%S).sql"
log "✅ Database backup created"

# 2. Pull latest changes
log "Pulling latest changes from Git..."
git fetch origin
git pull origin main
log "✅ Code updated"

# 3. Rebuild and restart containers
log "Rebuilding containers with latest changes..."
docker compose up -d --build

# 4. Apply new migrations (if any)
log "Applying database migrations..."
sleep 15  # Wait for containers to be ready
docker compose exec -T api npx prisma migrate deploy
log "✅ Database migrations applied"

# 5. Health check
log "Performing health check..."
if curl -f -s http://localhost:5000/api/health > /dev/null; then
    log "✅ Update completed successfully!"
else
    warn "Health check failed. Please check logs: docker compose logs -f api"
fi

log "=== UPDATE SUMMARY ==="
log "Code: Updated to latest"
log "Containers: Rebuilt and restarted"
log "Database: Migrated"
log "Backup: Created"

log "Frontend: http://localhost:3000"
log "API: http://localhost:5000"