# Docker Deployment Guide

## Архитектура контейнеров

```
┌─────────────┐    ┌──────────────┐    ┌────────────────┐
│  web (Nginx) │───▶│  api (Node)  │───▶│ db (PostgreSQL)│
│   :80/:443   │    │    :5000     │    │     :5432      │
└─────────────┘    └──────────────┘    └────────────────┘
      │                   │
  certbot            uploads_data
  (SSL only)           (volume)
```

---

## Файлы конфигурации

| Файл | Назначение |
|------|-----------|
| `docker-compose.yml` | Базовый стек (db + api + web) |
| `docker-compose.dev.yml` | Dev-стек с hot reload |
| `docker-compose.ssl.yml` | SSL overlay (certbot + HTTPS) |
| `server/Dockerfile` | Multi-stage production build backend |
| `client/Dockerfile` | Multi-stage production build frontend |
| `client/nginx.conf` | Nginx для HTTP-only |
| `nginx/nginx.conf` | Nginx для HTTPS + SSL termination |
| `init-letsencrypt.sh` | Первичная выдача SSL-сертификата |

---

## Production Deploy (HTTP)

```bash
# 1. Настроить .env
cp .env.example .env
nano .env

# 2. Собрать и запустить
docker compose up -d --build

# 3. Проверить health
docker compose ps
curl -s http://localhost/api/health/ready | jq
```

## Production Deploy (HTTPS)

```bash
# 1. Убедиться что DNS A-запись указывает на сервер
# 2. Настроить .env
DOMAIN=equipment.youruni.edu
CERTBOT_EMAIL=it@youruni.edu
ALLOWED_ORIGINS=https://equipment.youruni.edu

# 3. Получить сертификат
chmod +x init-letsencrypt.sh && ./init-letsencrypt.sh

# 4. Запустить
docker compose -f docker-compose.yml -f docker-compose.ssl.yml up -d
```

---

## Обновление (Rollback-safe)

```bash
# 1. Забэкапить БД
docker compose exec db pg_dump -U equipment_user equipment_db > backup_$(date +%F).sql

# 2. Подтянуть изменения
git pull origin main

# 3. Пересобрать и запустить
docker compose up -d --build

# 4. Проверить readiness
curl -s http://localhost/api/health/ready

# Откат при проблеме:
git checkout <previous-commit>
cat backup_YYYY-MM-DD.sql | docker compose exec -T db psql -U equipment_user equipment_db
docker compose up -d --build
```

---

## Troubleshooting

### API не запускается
```bash
docker compose logs api --tail 50
# Частые причины:
# - DATABASE_URL некорректный
# - БД ещё не готова (healthcheck не прошёл)
# - Миграции не применились
docker compose exec api npx prisma migrate deploy
```

### Nginx 502 Bad Gateway
```bash
# API контейнер не отвечает:
docker compose ps          # проверить статус api
docker compose restart api
```

### Certbot не может получить сертификат
```bash
# Порт 80 должен быть открыт и DNS должен указывать на сервер
# Для тестирования используйте staging:
CERTBOT_STAGING=1 ./init-letsencrypt.sh
```

### Нет места на диске
```bash
docker system df            # показать использование
docker system prune -af     # очистить неиспользуемые образы
docker volume prune          # очистить неиспользуемые volumes (осторожно!)
```

---

## Volumes

| Volume | Содержимое | Бэкапить? |
|--------|-----------|-----------|
| `postgres_data` | Данные PostgreSQL | ✅ Обязательно |
| `uploads_data` | Загруженные файлы (фото) | ✅ Обязательно |
| `certbot/conf` | SSL-сертификаты | По необходимости |

### Бэкап volumes
```bash
# БД
docker compose exec db pg_dump -U equipment_user equipment_db | gzip > db_$(date +%F).sql.gz

# Файлы
docker run --rm -v esil_11_uploads_data:/data -v $(pwd):/backup alpine \
  tar czf /backup/uploads_$(date +%F).tar.gz -C /data .
```
