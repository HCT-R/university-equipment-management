#!/bin/bash

# Production Deployment Script
# Запуск проекта с помощью Docker Compose

set -e  # Выход при ошибке

echo "🚀 Starting Production Deployment..."

# Проверка наличия .env
if [ ! -f .env ]; then
    echo "❌ Error: .env file not found!"
    echo "📝 Please copy .env.example to .env and configure it:"
    echo "   cp .env.example .env"
    echo "   nano .env"
    exit 1
fi

# Проверка важных переменных
source .env

if [ "$JWT_SECRET" == "change_this_to_secure_random_string_minimum_32_characters_use_crypto_randomBytes" ]; then
    echo "⚠️  WARNING: Default JWT_SECRET detected!"
    echo "   Please generate a secure JWT_SECRET:"
    echo "   node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\""
    read -p "Continue anyway? (y/N) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

if [ "$POSTGRES_PASSWORD" == "change_this_secure_password_in_production" ]; then
    echo "⚠️  WARNING: Default POSTGRES_PASSWORD detected!"
    echo "   Please set a secure password in .env file"
    read -p "Continue anyway? (y/N) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

# Остановка существующих контейнеров
echo "🛑 Stopping existing containers..."
docker-compose down

# Сборка образов
echo "🏗️  Building Docker images..."
docker-compose build

# Запуск контейнеров
echo "🚀 Starting containers..."
docker-compose up -d

# Ожидание запуска БД
echo "⏳ Waiting for database to be ready..."
sleep 10

# Применение миграций
echo "📊 Running database migrations..."
docker-compose exec -T api npx prisma migrate deploy

# Проверка статуса
echo ""
echo "✅ Deployment complete!"
echo ""
echo "📊 Container status:"
docker-compose ps
echo ""
echo "🌐 Application is available at:"
echo "   Frontend: http://localhost"
echo "   Backend API: http://localhost:5000"
echo ""
echo "📝 Useful commands:"
echo "   View logs: docker-compose logs -f"
echo "   Stop: docker-compose down"
echo "   Restart: docker-compose restart"
echo ""
