# Environment Variables Configuration

## Client (.env)

Создайте файл `client/.env` на основе `client/.env.example`:

```bash
VITE_API_URL=http://localhost:5000
```

### Production

Для production используйте URL вашего API сервера:

```bash
VITE_API_URL=https://api.yourdomain.com
```

## Server (.env)

Создайте файл `server/.env` на основе `server/.env.example`:

```bash
DATABASE_URL="postgresql://user:password@localhost:5432/equipment_db?schema=public"
JWT_SECRET="your-secret-key-change-this-in-production"
PORT=5000
NODE_ENV=development
OPENAI_API_KEY="your-openai-api-key-optional"
```

### Production

Для production:

```bash
DATABASE_URL="postgresql://user:password@production-host:5432/equipment_db?schema=public"
JWT_SECRET="generate-strong-random-secret-minimum-32-characters"
PORT=5000
NODE_ENV=production
OPENAI_API_KEY="your-openai-api-key-if-needed"
```

## Важно

1. ⚠️ **Никогда не коммитьте .env файлы в Git**
2. ✅ Используйте .env.example как шаблон
3. 🔐 В production используйте криптостойкие секреты
4. 📝 Документируйте все переменные окружения

## Генерация JWT_SECRET

```bash
# Node.js
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# OpenSSL
openssl rand -hex 32
```

## Docker

Если используете Docker, передавайте переменные через:
- `docker-compose.yml` (env_file)
- Переменные окружения хоста
- Docker secrets (для production)

Пример в docker-compose.yml:

```yaml
services:
  api:
    env_file:
      - ./server/.env
    environment:
      - NODE_ENV=production
```
