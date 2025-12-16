# Production Deployment Guide

## 🚀 Quick Start (Рекомендуемый способ)

### Linux/macOS:
```bash
# 1. Клонирование репозитория
git clone https://github.com/your-repo/esil_11.git
cd esil_11

# 2. Автоматический deployment
chmod +x deploy-production.sh
./deploy-production.sh
```

### Windows:
```cmd
# 1. Клонирование репозитория
git clone https://github.com/your-repo/esil_11.git
cd esil_11

# 2. Автоматический deployment
deploy-production.bat
```

## 🔧 Manual Deployment Steps

### 1. Подготовка сервера
```bash
# Убедитесь что установлены:
- Docker Engine 20.10+
- Docker Compose 2.0+
- Git 2.30+
- curl (для health checks)
```

### 2. Клонирование и настройка
```bash
# Клонирование
git clone https://github.com/your-repo/esil_11.git
cd esil_11

# Создание .env
cp server/.env.example .env

# Генерация безопасного JWT_SECRET
openssl rand -hex 32
# Вставьте результат в .env как JWT_SECRET
```

### 3. Production .env Configuration
```env
# === БАЗА ДАННЫХ ===
DATABASE_URL="postgresql://prod_user:SECURE_PASSWORD@localhost:5432/equipment_prod"

# === БЕЗОПАСНОСТЬ ===
JWT_SECRET="your-64-char-secure-random-string"

# === СЕРВЕР ===
PORT=5000
NODE_ENV=production

# === CORS ===
ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com

# === DOCKER PATHS (автоматически) ===
PROJECT_ROOT=/app
SERVER_ROOT=/app
UPLOADS_DIR=/app/uploads
TEMPLATES_DIR=/app/templates
LOGS_DIR=/app/logs
```

### 4. Docker Deployment
```bash
# Запуск всех сервисов
docker compose up -d --build

# Проверка статуса
docker compose ps

# Просмотр логов
docker compose logs -f api
docker compose logs -f web
docker compose logs -f db
```

### 5. Database Migration
```bash
# Применение миграций
docker compose exec api npx prisma migrate deploy

# Заполнение начальными данными (опционально)
docker compose exec api npm run seed
```

### 6. Health Checks
```bash
# API health check
curl http://localhost:5000/api/health

# Frontend check  
curl http://localhost:3000

# Database connection test
docker compose exec db psql -U equipment_user -d equipment_db -c "SELECT 1"
```

## 🔄 Updates and Maintenance

### Обновление кода:
```bash
# Linux/macOS
./update-production.sh

# Windows - manual:
git pull origin main
docker compose up -d --build
docker compose exec api npx prisma migrate deploy
```

### Backup Database:
```bash
# Создание backup
docker compose exec db pg_dump -U equipment_user equipment_db > backup_$(date +%Y%m%d).sql

# Восстановление backup
docker compose exec -T db psql -U equipment_user -d equipment_db < backup_20231215.sql
```

### Просмотр логов:
```bash
# Все сервисы
docker compose logs -f

# Конкретный сервис
docker compose logs -f api
docker compose logs -f web  
docker compose logs -f db

# Winston logs из контейнера
docker compose exec api cat logs/combined.log
docker compose exec api tail -f logs/combined.log
```

## 🌐 Nginx Reverse Proxy (Production Setup)

### Nginx конфигурация:
```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;
    
    # Redirect HTTP to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com www.yourdomain.com;
    
    # SSL Configuration
    ssl_certificate /path/to/certificate.crt;
    ssl_certificate_key /path/to/private.key;
    
    # Frontend (React)
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
    
    # API Backend (Node.js)
    location /api {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        
        # Rate limiting (дополнительно к Express)
        limit_req zone=api burst=20 nodelay;
    }
    
    # Static files (uploads)
    location /uploads {
        proxy_pass http://localhost:5000;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}

# Rate limiting zone
http {
    limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
}
```

## 🔒 Security Checklist

### ✅ Completed (автоматически):
- [x] Helmet.js security headers
- [x] Rate limiting (Express)  
- [x] CORS configuration
- [x] Environment variables security
- [x] JWT tokens
- [x] Path traversal protection
- [x] Request size limits

### 🔧 Manual Setup Required:
- [ ] SSL/TLS certificates (Let's Encrypt)
- [ ] Firewall configuration (ufw/iptables)
- [ ] Nginx rate limiting
- [ ] Database user permissions  
- [ ] Server hardening
- [ ] Backup encryption

## 📊 Monitoring and Alerts

### Log Files Locations:
```bash
# Winston logs (в контейнере)
/app/logs/combined.log    # Все логи
/app/logs/error.log       # Только ошибки

# Docker logs  
docker compose logs api  # Application logs
docker compose logs db   # Database logs
```

### Health Checks:
```bash
# Automated monitoring
curl http://localhost:5000/api/health

# Expected response:
{"status":"OK","message":"Server is running"}
```

### Performance Monitoring:
```bash
# Container stats
docker compose top
docker stats $(docker compose ps -q)

# Database performance
docker compose exec db pg_stat_statements
```

## 🚨 Troubleshooting

### Common Issues:

#### Container не запускается:
```bash
# Проверить логи
docker compose logs api

# Пересобрать образы
docker compose build --no-cache
docker compose up -d
```

#### Database connection failed:
```bash
# Проверить статус БД
docker compose logs db

# Проверить connection string в .env
docker compose exec api printenv DATABASE_URL
```

#### Prisma migration failed:
```bash
# Ручная миграция
docker compose exec api npx prisma migrate deploy --force

# Сброс БД (ОСТОРОЖНО!)
docker compose exec api npx prisma migrate reset --force
```

#### Port already in use:
```bash
# Найти процесс
lsof -i :5000
lsof -i :3000

# Остановить conflicting services
docker compose down
sudo systemctl stop nginx  # если запущен локально
```

## 🎯 Success Verification

После успешного deployment доступны:

- **Frontend:** http://localhost:3000 (или https://yourdomain.com)
- **API:** http://localhost:5000/api/health  
- **Database:** PostgreSQL на порту 5432
- **Logs:** Structured JSON логи в /app/logs/
- **Uploads:** File storage в /app/uploads/

### Final Test:
1. ✅ Откройте frontend в браузере
2. ✅ Выполните login (admin@university.com / admin123)
3. ✅ Создайте test equipment
4. ✅ Проверьте API response (/api/health)
5. ✅ Убедитесь что логи пишутся (docker compose logs -f api)

**🎉 Equipment Management System успешно развернут в production!**