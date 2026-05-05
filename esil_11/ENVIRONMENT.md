# Переменные окружения

## Обязательные

| Переменная | Описание | Пример |
|------------|----------|--------|
| `JWT_SECRET` | Секрет для подписи JWT-токенов (≥ 32 символа) | Сгенерировать: `node server/generate-secrets.js` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@localhost:5432/equipment_db?schema=public` |
| `POSTGRES_USER` | Пользователь БД (docker compose) | `equipment_user` |
| `POSTGRES_PASSWORD` | Пароль БД (docker compose) | Криптостойкий пароль |
| `POSTGRES_DB` | Имя базы данных | `equipment_db` |

## Backend

| Переменная | Описание | По умолчанию |
|------------|----------|-------------|
| `PORT` | Порт Express-сервера | `5000` |
| `NODE_ENV` | Окружение | `development` |
| `ALLOWED_ORIGINS` | Разрешённые CORS-источники (через запятую) | `http://localhost:3000,http://localhost:5173` |
| `OPENAI_API_KEY` | Ключ OpenAI API (для AI-ассистента) | _(пусто — AI отключён)_ |
| `OPENAI_MODEL` | Модель OpenAI для AI-ассистента | `gpt-5-mini` |
| `LOG_LEVEL` | Уровень логирования Winston | `info` |
| `SHUTDOWN_TIMEOUT_MS` | Таймаут graceful shutdown (мс) | `15000` |

## Frontend (build-time)

| Переменная | Описание | По умолчанию |
|------------|----------|-------------|
| `VITE_API_URL` | URL backend API | `http://localhost:5000` |
| `VITE_SENTRY_DSN` | Sentry DSN для фронтенда | _(пусто — Sentry отключён)_ |

## Docker / SSL

| Переменная | Описание | По умолчанию |
|------------|----------|-------------|
| `DOMAIN` | Доменное имя для SSL-сертификата | `localhost` |
| `CERTBOT_EMAIL` | Email для Let's Encrypt | `admin@$DOMAIN` |
| `CERTBOT_STAGING` | Использовать staging CA (для тестов) | `0` |

## Пути (в Docker автоматически)

| Переменная | Описание | По умолчанию |
|------------|----------|-------------|
| `PROJECT_ROOT` | Корень проекта | `path.resolve(__dirname, '../..')` |
| `SERVER_ROOT` | Корень сервера | `path.resolve(__dirname, '..')` |
| `UPLOADS_DIR` | Директория загрузок | `$SERVER_ROOT/uploads` |
| `TEMPLATES_DIR` | Директория шаблонов | `$SERVER_ROOT/templates` |
| `LOGS_DIR` | Директория логов | `$SERVER_ROOT/logs` |

---

## Пример .env для production

```env
# === Database ===
POSTGRES_USER=equipment_user
POSTGRES_PASSWORD=<your-strong-password>
POSTGRES_DB=equipment_db
DATABASE_URL=postgresql://equipment_user:<your-strong-password>@db:5432/equipment_db?schema=public

# === Auth ===
JWT_SECRET=<generate-via-node-server/generate-secrets.js>

# === App ===
NODE_ENV=production
PORT=5000
ALLOWED_ORIGINS=https://equipment.youruni.edu

# === AI (optional) ===
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-5-mini

# === SSL (optional) ===
DOMAIN=equipment.youruni.edu
CERTBOT_EMAIL=it@youruni.edu

# === Frontend build ===
VITE_API_URL=https://equipment.youruni.edu
```

---

## Генерация секретов

```bash
# Показать сгенерированные секреты
node server/generate-secrets.js

# Создать .env.production с секретами
node server/generate-secrets.js --create

# Валидировать существующий .env
node server/generate-secrets.js --validate
```
