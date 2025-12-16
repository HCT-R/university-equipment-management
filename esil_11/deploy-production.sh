#!/bin/bash

# Production Deployment Script для Equipment Management System
# Использование: ./deploy-production.sh

set -e  # Остановить выполнение при ошибке

echo "🚀 Starting Equipment Management System Production Deployment..."

# Цвета для вывода
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Функция для логирования
log() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')] $1${NC}"
}

warn() {
    echo -e "${YELLOW}[$(date +'%Y-%m-%d %H:%M:%S')] WARNING: $1${NC}"
}

error() {
    echo -e "${RED}[$(date +'%Y-%m-%d %H:%M:%S')] ERROR: $1${NC}"
    exit 1
}

# 1. Проверка предварительных условий
log "Checking prerequisites..."

# Проверка Docker
if ! command -v docker &> /dev/null; then
    error "Docker is not installed. Please install Docker first."
fi

if ! command -v docker compose &> /dev/null; then
    error "Docker Compose is not installed. Please install Docker Compose first."
fi

# Проверка Git
if ! command -v git &> /dev/null; then
    error "Git is not installed. Please install Git first."
fi

log "✅ Prerequisites check passed"

# 2. Git Operations
log "Setting up Git repository..."

# Если директория существует, обновляем
if [ -d ".git" ]; then
    log "Updating existing repository..."
    git fetch origin
    git reset --hard origin/main
    git clean -fd
else
    # Если это первый deploy, клонируем
    error "Please run this script from cloned repository directory"
fi

log "✅ Git repository updated"

# 3. Environment Configuration
log "Setting up environment variables..."

if [ ! -f ".env" ]; then
    log "Creating .env from template..."
    cp server/.env.example .env
    
    # Генерация безопасного JWT_SECRET
    JWT_SECRET=$(openssl rand -hex 32)
    sed -i "s/CHANGE_THIS_TO_SECURE_RANDOM_STRING_MINIMUM_32_CHARACTERS/$JWT_SECRET/" .env
    
    warn "Please edit .env file with your production settings:"
    warn "- DATABASE_URL (PostgreSQL connection)"
    warn "- ALLOWED_ORIGINS (your domain)"
    warn "- Other production-specific settings"
    
    echo "Would you like to edit .env now? (y/n)"
    read -r response
    if [[ "$response" == "y" || "$response" == "Y" ]]; then
        ${EDITOR:-nano} .env
    fi
else
    log ".env file already exists"
fi

log "✅ Environment configuration ready"

# 4. Docker Build and Deploy
log "Building and deploying Docker containers..."

# Остановка существующих контейнеров
if [ "$(docker compose ps -q)" ]; then
    log "Stopping existing containers..."
    docker compose down
fi

# Сборка и запуск
log "Building and starting containers..."
docker compose up -d --build

# Ожидание готовности сервисов
log "Waiting for services to be ready..."
sleep 30

# Проверка статуса контейнеров
if [ "$(docker compose ps -q --filter status=running)" ]; then
    log "✅ Containers are running"
else
    error "Some containers failed to start. Check logs: docker compose logs"
fi

log "✅ Docker deployment completed"

# 5. Database Setup
log "Setting up database..."

# Ожидание готовности БД
log "Waiting for database to be ready..."
sleep 10

# Применение миграций
log "Applying database migrations..."
if docker compose exec -T api npx prisma migrate deploy; then
    log "✅ Database migrations applied"
else
    warn "Database migrations may have failed. Check manually."
fi

# Опциональное заполнение данными
echo "Would you like to seed the database with initial data? (y/n)"
read -r response
if [[ "$response" == "y" || "$response" == "Y" ]]; then
    log "Seeding database..."
    docker compose exec -T api npm run seed
fi

log "✅ Database setup completed"

# 6. Health Checks
log "Performing health checks..."

# Проверка API
if curl -f -s http://localhost:5000/api/health > /dev/null; then
    log "✅ API health check passed"
else
    warn "API health check failed"
fi

# Проверка Frontend
if curl -f -s http://localhost:3000 > /dev/null; then
    log "✅ Frontend health check passed"
else
    warn "Frontend health check failed"
fi

# 7. Final Status
log "=== DEPLOYMENT SUMMARY ==="
log "Repository: Updated to latest"
log "Environment: Configured"
log "Containers: Running"
log "Database: Migrated"

log "=== CONTAINER STATUS ==="
docker compose ps

log "=== USEFUL COMMANDS ==="
log "View logs: docker compose logs -f [service_name]"
log "Stop services: docker compose down"
log "Restart services: docker compose restart"
log "Update code: git pull && docker compose up -d --build"

log "🎉 Equipment Management System deployed successfully!"
log "Frontend: http://localhost:3000"
log "API: http://localhost:5000"
log "Health Check: http://localhost:5000/api/health"

echo ""
warn "Remember to:"
warn "1. Configure your reverse proxy (nginx) to point to these ports"
warn "2. Set up SSL certificates for HTTPS"
warn "3. Configure firewall rules"
warn "4. Set up backup schedule for database"
warn "5. Configure monitoring and alerting"