#!/usr/bin/env node

/**
 * Генератор безопасных секретов для production
 * 
 * Использование:
 *   node generate-secrets.js
 *   node generate-secrets.js --env-file .env.production
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// Генерация секретов
function generateSecrets() {
  return {
    jwtSecret: crypto.randomBytes(32).toString('hex'),
    dbPassword: crypto.randomBytes(16).toString('hex'),
    sessionSecret: crypto.randomBytes(24).toString('hex')
  };
}

// Вывод секретов в консоль
function displaySecrets() {
  const secrets = generateSecrets();
  
  console.log('\n🔒 СГЕНЕРИРОВАННЫЕ БЕЗОПАСНЫЕ СЕКРЕТЫ');
  console.log('=====================================\n');
  
  console.log('JWT_SECRET (для подписи токенов):');
  console.log(secrets.jwtSecret);
  console.log('');
  
  console.log('POSTGRES_PASSWORD (для базы данных):');
  console.log(secrets.dbPassword);
  console.log('');
  
  console.log('SESSION_SECRET (для сессий):');
  console.log(secrets.sessionSecret);
  console.log('');
  
  console.log('⚠️  ВАЖНО:');
  console.log('- Сохраните эти секреты в безопасном месте');
  console.log('- НЕ добавляйте их в Git репозиторий');
  console.log('- Используйте разные секреты для каждого окружения');
  console.log('');
  
  return secrets;
}

// Создание .env файла
function createEnvFile(envFile) {
  const secrets = generateSecrets();
  const envPath = path.join(__dirname, envFile);
  
  const envContent = `# Production Environment Variables
# Сгенерировано: ${new Date().toLocaleDateString('ru-RU')}

# База данных PostgreSQL
DATABASE_URL="postgresql://equipment_user:${secrets.dbPassword}@localhost:5432/equipment_db?schema=public"

# Криптостойкий JWT секрет
JWT_SECRET="${secrets.jwtSecret}"

# Порт сервера
PORT=5000

# Режим запуска
NODE_ENV=production

# AI Ассистент (опционально)
OPENAI_API_KEY=""

# Дополнительные настройки для production
LOG_LEVEL=info
CORS_ORIGIN="https://yourdomain.com,https://www.yourdomain.com"
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
UPLOAD_SIZE_LIMIT=10485760
SESSION_TIMEOUT=3600
SESSION_SECRET="${secrets.sessionSecret}"
`;

  fs.writeFileSync(envPath, envContent, 'utf8');
  console.log(`\n✅ Файл ${envFile} создан с безопасными секретами!`);
  console.log(`📂 Путь: ${envPath}`);
  console.log('');
  console.log('⚠️  НЕ ЗАБУДЬТЕ:');
  console.log('1. Изменить CORS_ORIGIN на ваш домен');
  console.log('2. Настроить подключение к базе данных');
  console.log('3. Добавить OPENAI_API_KEY если нужен AI ассистент');
  console.log('4. Добавить файл в .gitignore');
}

// Валидация существующего .env
function validateEnv(envFile) {
  const envPath = path.join(__dirname, envFile);
  
  if (!fs.existsSync(envPath)) {
    console.log(`❌ Файл ${envFile} не найден`);
    return false;
  }
  
  const content = fs.readFileSync(envPath, 'utf8');
  const issues = [];
  
  // Проверки безопасности
  if (content.includes('your-secret-key') || content.includes('change-this')) {
    issues.push('Используются секреты по умолчанию');
  }
  
  if (content.includes('JWT_SECRET="dev_')) {
    issues.push('Используется development JWT_SECRET');
  }
  
  if (content.includes('password@localhost') && content.includes('admin')) {
    issues.push('Небезопасный пароль базы данных');
  }
  
  const jwtMatch = content.match(/JWT_SECRET="([^"]+)"/);
  if (jwtMatch && jwtMatch[1].length < 32) {
    issues.push('JWT_SECRET слишком короткий (минимум 32 символа)');
  }
  
  if (issues.length === 0) {
    console.log(`✅ Файл ${envFile} прошел проверку безопасности`);
    return true;
  } else {
    console.log(`⚠️  Найдены проблемы безопасности в ${envFile}:`);
    issues.forEach((issue, i) => console.log(`${i + 1}. ${issue}`));
    console.log('');
    console.log('🔧 Рекомендация: запустите скрипт для генерации новых секретов');
    return false;
  }
}

// Основная функция
function main() {
  const args = process.argv.slice(2);
  const envFile = args.find(arg => arg.includes('.env')) || '.env.production';
  
  if (args.includes('--help') || args.includes('-h')) {
    console.log('');
    console.log('🔒 Генератор безопасных секретов');
    console.log('================================');
    console.log('');
    console.log('Использование:');
    console.log('  node generate-secrets.js                    # Показать секреты');
    console.log('  node generate-secrets.js --create           # Создать .env.production');
    console.log('  node generate-secrets.js --env-file .env    # Создать конкретный файл');
    console.log('  node generate-secrets.js --validate         # Проверить .env файл');
    console.log('');
    return;
  }
  
  if (args.includes('--validate')) {
    validateEnv(envFile);
  } else if (args.includes('--create') || args.includes('--env-file')) {
    createEnvFile(envFile);
  } else {
    displaySecrets();
  }
}

if (require.main === module) {
  main();
}

module.exports = { generateSecrets, validateEnv };