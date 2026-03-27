# Быстрый старт

## Требования
- **Node.js** 18 LTS
- **PostgreSQL** 15+
- **npm** 9+

---

## Локальная установка (без Docker)

```bash
# 1. Клонировать репозиторий
git clone <repo-url> && cd esil_11

# 2. Установить все зависимости
npm run install:all

# 3. Создать .env для backend
cp server/.env.example server/.env   # отредактировать DATABASE_URL, JWT_SECRET

# 4. Применить миграции
cd server && npx prisma migrate deploy && cd ..

# 5. (Необязательно) Создать администратора
cd server && npm run create-user && cd ..

# 6. Запустить dev-сервер (backend + frontend)
npm run dev
```

Frontend: http://localhost:3000  
Backend API: http://localhost:5000  
Prisma Studio: `cd server && npx prisma studio`

---

## Запуск через Docker Compose (production)

```bash
# 1. Скопировать пример .env и настроить
cp .env.example .env
# обязательно: JWT_SECRET, POSTGRES_PASSWORD, DOMAIN

# 2. Запусить
docker compose up -d --build

# 3. Проверить статус
docker compose ps
curl http://localhost/api/health/ready
```

Frontend: http://localhost  
Backend API (прямой): http://localhost:5001  

---

## Запуск со SSL (production + HTTPS)

```bash
# 1. В .env указать домен и email
DOMAIN=myapp.example.com
CERTBOT_EMAIL=admin@example.com

# 2. Получить сертификат
chmod +x init-letsencrypt.sh
./init-letsencrypt.sh

# 3. Запустить стек с SSL overlay
docker compose -f docker-compose.yml -f docker-compose.ssl.yml up -d
```

---

## Полезные команды

| Действие | Команда |
|----------|---------|
| Логи backend | `docker compose logs -f api` |
| Логи nginx | `docker compose logs -f web` |
| Миграция БД | `docker compose exec api npx prisma migrate deploy` |
| Бэкап БД | `docker compose exec db pg_dump -U equipment_user equipment_db > backup.sql` |
| Восстановить БД | `cat backup.sql \| docker compose exec -T db psql -U equipment_user equipment_db` |
| Перезагрузить API | `docker compose restart api` |
| Пересобрать без кэша | `docker compose build --no-cache` |
