# Docker Deployment Guide

## Быстрый старт

### Development

```bash
# Создайте .env файл
cp .env.example .env

# Запустите все сервисы
docker-compose -f docker-compose.dev.yml up -d

# Или с пересборкой
docker-compose -f docker-compose.dev.yml up --build -d
```

Приложение будет доступно:
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000
- PostgreSQL: localhost:5432

### Production

```bash
# Создайте .env файл с production настройками
cp .env.example .env
# Отредактируйте .env и установите безопасные значения

# Запустите production сборку
docker-compose up -d

# Или с пересборкой
docker-compose up --build -d
```

Приложение будет доступно:
- Application: http://localhost (порт 80)
- Backend API: http://localhost:5000

## Управление контейнерами

### Просмотр логов

```bash
# Все сервисы
docker-compose logs -f

# Конкретный сервис
docker-compose logs -f api
docker-compose logs -f web
docker-compose logs -f db
```

### Остановка сервисов

```bash
# Остановить
docker-compose stop

# Остановить и удалить контейнеры
docker-compose down

# Остановить и удалить всё (включая volumes)
docker-compose down -v
```

### Перезапуск сервисов

```bash
# Перезапустить все
docker-compose restart

# Конкретный сервис
docker-compose restart api
```

## База данных

### Миграции

```bash
# Применить миграции
docker-compose exec api npx prisma migrate deploy

# Создать новую миграцию
docker-compose exec api npx prisma migrate dev --name migration_name

# Посмотреть статус миграций
docker-compose exec api npx prisma migrate status
```

### Prisma Studio

```bash
# Открыть Prisma Studio
docker-compose exec api npx prisma studio
```

Откроется на http://localhost:5555

### Seed данных

```bash
docker-compose exec api npm run seed
```

### Backup базы данных

```bash
# Создать backup
docker-compose exec db pg_dump -U equipment_user equipment_db > backup.sql

# Восстановить backup
docker-compose exec -T db psql -U equipment_user equipment_db < backup.sql
```

## Переменные окружения

### Production настройки

Обязательно измените в `.env`:

```bash
# Безопасный пароль БД
POSTGRES_PASSWORD=your_super_secure_password_here

# Сгенерируйте криптостойкий JWT секрет (минимум 32 символа)
JWT_SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")

# URL вашего production API
VITE_API_URL=https://api.yourdomain.com
```

## Troubleshooting

### Контейнеры не запускаются

```bash
# Проверить статус
docker-compose ps

# Посмотреть ошибки
docker-compose logs api
docker-compose logs db
```

### База данных недоступна

```bash
# Проверить health check
docker-compose ps

# Перезапустить БД
docker-compose restart db

# Проверить connection string
docker-compose exec api env | grep DATABASE_URL
```

### Проблемы с Puppeteer

Puppeteer уже настроен с Chromium в Alpine Linux. Если возникают проблемы:

```bash
# Проверить наличие Chromium
docker-compose exec api which chromium-browser

# Проверить переменные окружения
docker-compose exec api env | grep PUPPETEER
```

### Очистка Docker

```bash
# Удалить все неиспользуемые образы
docker image prune -a

# Удалить все volumes (⚠️ удалит данные БД)
docker volume prune

# Полная очистка Docker
docker system prune -a --volumes
```

## Production Deployment

### 1. Подготовка сервера

```bash
# Установить Docker и Docker Compose
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh

# Установить Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose
```

### 2. Клонирование проекта

```bash
git clone <your-repo-url>
cd university-equipment-management
```

### 3. Настройка окружения

```bash
cp .env.example .env
nano .env  # Отредактируйте переменные
```

### 4. Запуск

```bash
# Production сборка
docker-compose up -d --build

# Применить миграции
docker-compose exec api npx prisma migrate deploy

# Создать пользователя (опционально)
docker-compose exec api npm run seed
```

### 5. Настройка SSL (Let's Encrypt)

Добавьте в docker-compose.yml:

```yaml
services:
  nginx-proxy:
    image: nginxproxy/nginx-proxy
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - /var/run/docker.sock:/tmp/docker.sock:ro
      - certs:/etc/nginx/certs
      - html:/usr/share/nginx/html
      - vhost:/etc/nginx/vhost.d
    
  letsencrypt:
    image: nginxproxy/acme-companion
    volumes_from:
      - nginx-proxy
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock:ro
      - acme:/etc/acme.sh
    environment:
      DEFAULT_EMAIL: your-email@example.com
```

## Мониторинг

### Проверка здоровья сервисов

```bash
# Health checks
curl http://localhost:5000/api/health

# Статус контейнеров
docker-compose ps
```

### Использование ресурсов

```bash
docker stats
```

## Обновление приложения

```bash
# Остановить сервисы
docker-compose down

# Получить последние изменения
git pull

# Пересобрать и запустить
docker-compose up -d --build

# Применить миграции
docker-compose exec api npx prisma migrate deploy
```

## Security Checklist

- [ ] Изменены все пароли по умолчанию
- [ ] JWT_SECRET - криптостойкий (минимум 32 символа)
- [ ] POSTGRES_PASSWORD - надежный пароль
- [ ] .env файл не в Git (проверить .gitignore)
- [ ] Firewall настроен (только 80/443 открыты)
- [ ] SSL сертификаты установлены
- [ ] Regular backups настроены
- [ ] Docker volumes защищены

## Support

При возникновении проблем:
1. Проверьте логи: `docker-compose logs -f`
2. Проверьте статус: `docker-compose ps`
3. Проверьте переменные окружения
4. Обратитесь к документации Docker
