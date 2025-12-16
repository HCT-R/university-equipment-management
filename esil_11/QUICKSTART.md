# 🚀 Быстрый старт

## Метод 1: Docker (Самый простой) 🐳

### 1. Установите Docker
- Windows/macOS: [Docker Desktop](https://www.docker.com/products/docker-desktop)
- Linux: `curl -fsSL https://get.docker.com -o get-docker.sh && sh get-docker.sh`

### 2. Настройте переменные окружения
```bash
# Скопируйте шаблон
copy .env.example .env  # Windows
cp .env.example .env    # Linux/macOS

# Отредактируйте .env (измените пароли!)
notepad .env  # Windows
nano .env     # Linux/macOS
```

### 3. Запустите проект
```bash
# Windows
.\deploy.bat

# Linux/macOS
chmod +x deploy.sh
./deploy.sh
```

### 4. Откройте в браузере
- **Приложение:** http://localhost
- **Email:** admin@university.com
- **Пароль:** admin123

✅ **Готово!** Проект запущен в Docker контейнерах.

📖 Подробнее: [DOCKER_DEPLOYMENT.md](DOCKER_DEPLOYMENT.md)

---

## Метод 2: Локальная установка (Для разработчиков) 💻

### Перед запуском

### 1. Настройка PostgreSQL

Убедитесь, что PostgreSQL установлен и запущен. Создайте базу данных:

```sql
CREATE DATABASE equipment_db;
```

### 2. Настройка переменных окружения

Отредактируйте файл `server/.env`:

```env
DATABASE_URL="postgresql://ваш_пользователь:ваш_пароль@localhost:5432/equipment_db?schema=public"
JWT_SECRET="смените-этот-секрет-на-свой"
PORT=5000
NODE_ENV=development
```

### 3. Миграция базы данных

Для локальной разработки (создание и применение миграций):

```bash
cd server
npm run prisma:migrate
```

При первом запуске введите имя миграции, например: `init`

В production (CI/сервер) используйте `prisma migrate deploy` для применения уже подготовленных миграций:

```bash
cd server
npx prisma migrate deploy
npx prisma generate
```

### 4. (Опционально) Создание первого пользователя

1) Через скрипт (локально):

```bash
cd server
npx ts-node src/create-user.ts
```

2) Через API (Postman / curl):

POST `http://localhost:5000/api/auth/register` с телом:

```json
{
  "email": "admin@university.com",
  "password": "admin123",
  "firstName": "Админ",
  "lastName": "Системы",
  "role": "ADMIN"
}
```

3) Через Prisma Studio:

```bash
cd server
npm run prisma:studio
```

## 🎯 Запуск проекта

### Вариант 1: Запуск всего проекта (рекомендуется)

Из корневой папки проекта:

```bash
npm run dev
```

Это запустит:
- Backend на http://localhost:5000
- Frontend на http://localhost:3000

### Вариант 2: Запуск через VS Code Task

1. Нажмите `Ctrl+Shift+P` (Windows) или `Cmd+Shift+P` (Mac)
2. Выберите "Tasks: Run Task"
3. Выберите "Запуск Dev сервера (Backend + Frontend)"

### Вариант 3: Отдельный запуск

**Backend:**
```bash
npm run server:dev
```

**Frontend:**
```bash
npm run client:dev
```

## 📋 Первые шаги после запуска

1. Откройте http://localhost:3000
2. Войдите с созданными учетными данными
3. Начните добавлять оборудование и сотрудников
4. Попробуйте импорт из Excel (см. примеры в README.md)
5. Создайте акт передачи и экспортируйте в Word

## 🔧 Полезные команды

```bash
# Установить все зависимости
npm run install:all

# Собрать frontend
cd client && npm run build

# Запустить Prisma Studio (просмотр БД)
cd server && npm run prisma:studio

# Создать новую миграцию (локально)
cd server && npm run prisma:migrate

# Применить миграции на сервере/в CI
cd server && npx prisma migrate deploy
```

## ❗ Решение проблем

### Ошибка подключения к базе данных

1. Проверьте, что PostgreSQL запущен
2. Проверьте правильность DATABASE_URL в `.env`
3. Убедитесь, что база данных `equipment_db` создана

### Ошибки компиляции TypeScript

```bash
# Переустановите зависимости
npm run install:all
```

### Порт уже используется

Измените PORT в `server/.env` на другой (например, 5001)

## 📚 Дополнительная информация

Смотрите полную документацию в [README.md](../README.md)
