# Environment Security Guide

## 🔒 Безопасная настройка переменных окружения

### Генерация секретов

#### Автоматическая генерация (рекомендуется)
```bash
cd server
node generate-secrets.js                    # Показать секреты в консоли
node generate-secrets.js --create           # Создать .env.production
node generate-secrets.js --validate         # Проверить безопасность .env
```

#### Ручная генерация
```bash
# JWT Secret (минимум 32 символа)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Database Password (16 символов)
node -e "console.log(require('crypto').randomBytes(16).toString('hex'))"

# Session Secret (24 символа)
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
```

## 📁 Структура файлов окружения

```
server/
├── .env                 # Локальная разработка (в .gitignore)
├── .env.example         # Шаблон (в Git)
├── .env.development     # Dev настройки (в Git)
└── .env.production      # Production секреты (в .gitignore)
```

## ⚙️ Настройки по окружениям

### Development (.env.development)
```env
NODE_ENV=development
JWT_SECRET="dev_jwt_secret_for_development_only"
DATABASE_URL="postgresql://postgres:admin12345@localhost:5432/equipment_db"
LOG_LEVEL=debug
RATE_LIMIT_DISABLED=true
```

### Production (.env.production)
```env
NODE_ENV=production
JWT_SECRET="9bc006c5118bd6ac9d6f13af35d6a974230ee9806fe3d1de75d5ea1c748c85ed"
DATABASE_URL="postgresql://equipment_user:0996cb80cc2e22f248ccccb8e0844084@prod-db:5432/equipment_db"
LOG_LEVEL=info
CORS_ORIGIN="https://yourdomain.com"
RATE_LIMIT_MAX_REQUESTS=100
```

## 🛡️ Checklist безопасности

### JWT секреты
- [ ] Минимум 32 символа
- [ ] Сгенерирован криптостойким генератором
- [ ] Уникальный для каждого окружения
- [ ] Не содержит словарных слов
- [ ] Регулярно ротируется (раз в 6-12 месяцев)

### Пароли БД
- [ ] Минимум 16 символов
- [ ] Содержит цифры и буквы
- [ ] Уникальный для production
- [ ] Не используется по умолчанию (admin, password, etc.)
- [ ] Хранится в секретном хранилище

### CORS настройки
- [ ] Указаны только нужные домены
- [ ] Нет wildcard (*) в production
- [ ] HTTPS домены для production
- [ ] Поддомены указаны явно если нужны

## 🔐 Лучшие практики

### Хранение секретов
1. **Локально:** В .env файлах (не в Git)
2. **CI/CD:** Environment variables в GitHub/GitLab
3. **Production:** Docker secrets, Kubernetes secrets, HashiCorp Vault
4. **Cloud:** AWS Secrets Manager, Azure Key Vault, GCP Secret Manager

### Ротация секретов
```bash
# Генерация нового JWT секрета
NEW_JWT=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")

# Обновление в production (без даунтайма)
# 1. Добавить новый секрет как JWT_SECRET_NEW
# 2. Обновить код для поддержки обоих секретов
# 3. Постепенный переход на новый
# 4. Удаление старого через неделю
```

### Валидация конфигурации
```bash
# Проверка перед деплоем
node server/generate-secrets.js --validate

# Проверка в runtime
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters');
}
```

## 🚀 Deployment workflows

### Docker
```dockerfile
# В Dockerfile НЕ устанавливайте secrets
# ENV JWT_SECRET=... ❌ НЕПРАВИЛЬНО

# Правильно - через docker-compose или docker run
# docker run -e JWT_SECRET="${JWT_SECRET}" myapp
```

### Docker Compose
```yaml
services:
  api:
    environment:
      JWT_SECRET: ${JWT_SECRET}  # Из .env файла
      DATABASE_URL: ${DATABASE_URL}
    # Или из отдельного env файла
    env_file:
      - .env.production
```

### CI/CD (GitHub Actions)
```yaml
env:
  JWT_SECRET: ${{ secrets.JWT_SECRET }}
  DATABASE_URL: ${{ secrets.DATABASE_URL }}
```

## ⚠️ Что НИКОГДА не делать

❌ **НЕ коммитить секреты в Git**
```bash
# ПЛОХО
JWT_SECRET="abc123" # в коде
git add .env        # .env с секретами
```

❌ **НЕ логировать секреты**
```javascript
// ПЛОХО
console.log('JWT_SECRET:', process.env.JWT_SECRET);
```

❌ **НЕ передавать секреты в URL**
```javascript
// ПЛОХО
const url = `https://api.com/auth?token=${JWT_SECRET}`;
```

❌ **НЕ использовать слабые секреты**
```env
# ПЛОХО
JWT_SECRET="password123"
JWT_SECRET="admin"
JWT_SECRET="myapp_secret"
```

## 🔍 Проверка на утечки

### Pre-commit hooks
```json
{
  "scripts": {
    "security-check": "node server/generate-secrets.js --validate"
  }
}
```

### Регулярные проверки
```bash
# Поиск потенциальных секретов в коде
git log --all --full-history -- **/*.env
grep -r "JWT_SECRET\|DATABASE_URL" . --include="*.js" --include="*.ts"
```

### Инструменты сканирования
- **git-secrets** - предотвращает коммит секретов
- **truffleHog** - поиск секретов в Git истории
- **detect-secrets** - обнаружение потенциальных секретов

## 📞 В случае компрометации

### Немедленные действия
1. **Сменить все секреты** (JWT, БД, API ключи)
2. **Инвалидировать активные токены**
3. **Проверить логи на подозрительную активность**
4. **Уведомить команду и пользователей**

### Восстановление
```bash
# 1. Генерация новых секретов
node server/generate-secrets.js --create

# 2. Обновление production
# 3. Рестарт всех сервисов
docker-compose restart

# 4. Принудительный logout всех пользователей
# (очистка Redis/сессий)
```

## 📋 Templates

### .env.production template
```env
# Production Environment - Generated $(date)
DATABASE_URL="postgresql://equipment_user:SECURE_PASSWORD@prod-db:5432/equipment_db"
JWT_SECRET="SECURE_32_PLUS_CHARACTER_SECRET"
NODE_ENV=production
LOG_LEVEL=info
CORS_ORIGIN="https://yourdomain.com,https://api.yourdomain.com"
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
UPLOAD_SIZE_LIMIT=10485760
SESSION_TIMEOUT=3600
```

### Security validation script
```javascript
const requiredVars = ['JWT_SECRET', 'DATABASE_URL'];
const securityChecks = {
  JWT_SECRET: (val) => val.length >= 32 && !val.includes('dev_'),
  DATABASE_URL: (val) => !val.includes('admin') && !val.includes('password')
};

requiredVars.forEach(varName => {
  const value = process.env[varName];
  if (!value) throw new Error(`Missing ${varName}`);
  if (!securityChecks[varName]?.(value)) {
    throw new Error(`Insecure ${varName}`);
  }
});
```