# 🏢 Система учета оборудования университета

Полнофункциональное веб-приложение для внутреннего учета оборудования университета с поддержкой импорта/экспорта Excel и генерацией документов Word.

**Production-ready** с enterprise-level security и **one-click deployment** 🚀

## ⚡ ONE-CLICK SETUP

### Windows (Самый простой способ):
1. **Скачайте проект** (ZIP или Git clone)
2. **Запустите `SETUP.bat`** как администратор  
3. **Ждите 5-10 минут** ☕
4. **Готово!** Приложение на http://localhost:3000

### Linux/macOS:
```bash
chmod +x SETUP.sh && ./SETUP.sh
```

### 🔑 Данные для входа:
- **Email:** admin@university.com
- **Пароль:** admin123

### ✨ Что устанавливается автоматически:
- ✅ Docker Desktop (если нужно)
- ✅ PostgreSQL база данных  
- ✅ Node.js Backend API
- ✅ React Frontend
- ✅ Все зависимости и настройки
- ✅ Безопасные конфигурации
- ✅ Тестовые данные

**Результат:** Полностью работающая система за одну команду! 🎉

## 🚀 Технологии

### Backend
- **Node.js** + **Express** + **TypeScript**
- **PostgreSQL** - база данных
- **Prisma** - ORM
- **JWT** - аутентификация
- **xlsx**, **exceljs** - работа с Excel
- **docxtemplater** - генерация Word документов

### Frontend
- **React** + **TypeScript**
- **React Router** - маршрутизация
- **TanStack Query** - управление состоянием сервера
- **Zustand** - управление состоянием клиента
- **Axios** - HTTP клиент
- **Vite** - сборщик

## 📋 Функциональность

- ✅ Учет оборудования (ноутбуки, ПК, оргтехника)
- ✅ Управление сотрудниками
- ✅ Создание актов передачи оборудования
- ✅ Импорт оборудования и сотрудников из Excel
- ✅ Экспорт данных в Excel
- ✅ Генерация актов в формате Word
- ✅ История перемещений техники
- ✅ Аутентификация и авторизация
- ✅ Инвентарные номера и даты поступления
- ✅ Закрепление оборудования за сотрудниками

## 🛠️ Установка и запуск

### Выбор метода установки

Проект поддерживает два способа запуска:
1. **🐳 Docker (рекомендуется)** - готовая production-сборка с одной командой
2. **💻 Локальная установка** - для разработки

---

## 🐳 Быстрый запуск с Docker (Production)

### Предварительные требования
- Docker >= 20.10
- Docker Compose >= 2.0

### Запуск одной командой

**Windows:**
```bash
.\deploy.bat
```

**Linux/macOS:**
```bash
chmod +x deploy.sh
./deploy.sh
```

Приложение будет доступно:
- Frontend: http://localhost
- Backend API: http://localhost:5000

**Логин по умолчанию:**
- Email: `admin@university.com`
- Пароль: `admin123`

📖 **Подробная документация:** См. [DOCKER_DEPLOYMENT.md](DOCKER_DEPLOYMENT.md)

---

## 💻 Локальная установка (Development)

### Предварительные требования

- Node.js >= 18
- PostgreSQL >= 14
- npm или yarn

### 1. Клонирование репозитория

```bash
git clone <repository-url>
cd esil_11
```

### 2. Установка зависимостей

```bash
npm run install:all
```

Эта команда установит зависимости для корневого проекта, backend и frontend.

### 3. Настройка базы данных

1. Создайте базу данных PostgreSQL:
```sql
CREATE DATABASE equipment_db;
```

2. Скопируйте `.env.example` в `.env` в папке `server`:
```bash
cd server
copy .env.example .env
```

3. Отредактируйте `.env` и укажите данные для подключения к БД:
```env
DATABASE_URL="postgresql://user:password@localhost:5432/equipment_db?schema=public"
JWT_SECRET="your-secret-key-change-this-in-production"
PORT=5000
NODE_ENV=development
```

### 4. Миграция базы данных

Для локальной разработки (с Shadow DB, автоматической генерацией миграций):

```bash
cd server
# Создать миграцию и применить локально
npm run prisma:migrate
# Сгенерировать Prisma Client (если не выполнено автоматически)
npm run prisma:generate
```

Для деплоя в production используйте `prisma migrate deploy` (на CI или на сервере), чтобы применить уже подготовленные миграции без генерации новых:

```bash
# В окружении production (на сервере или в CI)
cd server
# Убедитесь, что DATABASE_URL указывает на production БД
npx prisma migrate deploy
npx prisma generate
```

### 5. Создание первого пользователя (администратора)

Есть несколько способов создать администратора.

1) Через скрипт `create-user.ts` (удобно для локальной разработки):

```bash
cd server
npx ts-node src/create-user.ts
```

Если скрипт выполнится успешно, он выведет email и пароль (`admin@university.com` / `admin123`) либо сообщит, что пользователь уже создан.

2) Через Prisma Studio (GUI):

```bash
cd server
npm run prisma:studio
```

3) Через API (например, curl или Postman):

POST `http://localhost:5000/api/auth/register`

Body (JSON):

```json
{
  "email": "admin@university.com",
  "password": "admin123",
  "firstName": "Админ",
  "lastName": "Система",
  "role": "ADMIN"
}
```

### 6. Запуск проекта

#### Режим разработки (одновременный запуск backend и frontend)

Из корневой папки:
```bash
npm run dev
```

Backend будет доступен на http://localhost:5000
Frontend будет доступен на http://localhost:3000

#### Отдельный запуск

Backend:
```bash
npm run server:dev
```

Frontend:
```bash
npm run client:dev
```

#### Production сборка и запуск

Рекомендуемый порядок для production:

1. Установите зависимости на сервере

```bash
cd /path/to/esil_11
npm ci --production
cd server
npm ci --production
```

2. Установите переменные окружения (`server/.env`) и примените миграции:

```bash
cd server
npx prisma migrate deploy
npx prisma generate
```

3. Соберите frontend и переместите артефакты в папку, которую будет раздавать сервер (обычно `server/public`), либо разверните frontend отдельно:

```bash
cd /path/to/esil_11/client
npm run build
# затем скопируйте содержимое dist в вашу HTTP-папку или настройте static-раздачу
```

4. Запустите backend-процесс через процесс-менеджер (pm2, systemd и т.д.):

```bash
cd server
# пример с pm2
npx pm2 start dist/index.js --name equipment-server
npx pm2 save
```

5. Для обновлений: создайте миграцию локально, закоммитьте её и в CI/на сервере выполните `npx prisma migrate deploy`.


## 📁 Структура проекта

```
esil_11/
├── server/                 # Backend приложение
│   ├── src/
│   │   ├── routes/        # API маршруты
│   │   ├── middleware/    # Middleware (auth, error handling)
│   │   └── index.ts       # Точка входа
│   ├── prisma/
│   │   └── schema.prisma  # Схема базы данных
│   ├── templates/         # Шаблоны Word документов
│   └── package.json
│
├── client/                # Frontend приложение
│   ├── src/
│   │   ├── api/          # API клиент
│   │   ├── components/   # React компоненты
│   │   ├── pages/        # Страницы
│   │   ├── store/        # Zustand хранилища
│   │   └── main.tsx      # Точка входа
│   └── package.json
│
├── .github/
│   └── copilot-instructions.md
└── package.json           # Корневой package.json
```

## 🔑 API Endpoints

### Аутентификация
- `POST /api/auth/register` - Регистрация
- `POST /api/auth/login` - Вход

### Оборудование
- `GET /api/equipment` - Получить все оборудование
- `POST /api/equipment` - Создать оборудование
- `PUT /api/equipment/:id` - Обновить оборудование
- `DELETE /api/equipment/:id` - Удалить оборудование
- `POST /api/equipment/:id/assign` - Назначить сотруднику
- `POST /api/equipment/:id/unassign` - Освободить оборудование

### Сотрудники
- `GET /api/employees` - Получить всех сотрудников
- `POST /api/employees` - Создать сотрудника
- `PUT /api/employees/:id` - Обновить сотрудника
- `DELETE /api/employees/:id` - Удалить сотрудника

### Акты
- `GET /api/acts` - Получить все акты
- `POST /api/acts` - Создать акт
- `GET /api/acts/:id` - Получить акт по ID
- `PUT /api/acts/:id` - Обновить акт
- `DELETE /api/acts/:id` - Удалить акт

### Импорт/Экспорт
- `POST /api/import-export/equipment/import` - Импорт оборудования из Excel
- `GET /api/import-export/equipment/export` - Экспорт оборудования в Excel
- `POST /api/import-export/employees/import` - Импорт сотрудников из Excel
- `GET /api/import-export/employees/export` - Экспорт сотрудников в Excel
- `GET /api/import-export/act/:id/export` - Экспорт акта в Word

## 📊 Импорт данных из Excel

### Формат для импорта оборудования

Excel файл должен содержать следующие колонки:
- Инвентарный номер
- Название
- Тип (LAPTOP, DESKTOP, MONITOR, PRINTER и т.д.)
- Модель
- Серийный номер
- Производитель
- Дата покупки
- Цена
- Статус (AVAILABLE, IN_USE, IN_REPAIR, RETIRED, LOST)
- Описание

### Формат для импорта сотрудников

Excel файл должен содержать следующие колонки:
- Фамилия
- Имя
- Отчество
- Должность
- Подразделение
- Телефон
- Email

## 📝 Шаблоны Word документов

Для генерации актов в Word необходимо создать шаблон в папке `server/templates/act-template.docx` с следующими переменными:

- `{actNumber}` - Номер акта
- `{actDate}` - Дата акта
- `{actType}` - Тип акта
- `{receiverName}` - ФИО получателя
- `{receiverPosition}` - Должность получателя
- `{receiverDepartment}` - Подразделение получателя
- `{#equipment}` - Начало списка оборудования
  - `{name}` - Название
  - `{inventoryNumber}` - Инвентарный номер
  - `{model}` - Модель
  - `{serialNumber}` - Серийный номер
- `{/equipment}` - Конец списка оборудования
- `{notes}` - Примечания
- `{currentDate}` - Текущая дата

## 🔒 Роли пользователей

- **ADMIN** - Полный доступ ко всем функциям
- **MANAGER** - Доступ к управлению оборудованием и сотрудниками
- **USER** - Просмотр данных

## 🚀 Дальнейшее развитие

- [ ] Дашборд с графиками и статистикой
- [ ] Уведомления о просроченных сроках
- [ ] QR-коды для оборудования
- [ ] Мобильная версия
- [ ] Интеграция с Active Directory
- [ ] Автоматические отчеты
- [ ] История изменений с возможностью отката
- [ ] Система заявок на ремонт
- [ ] Бронирование оборудования

## 📄 Лицензия

MIT

## 👨‍💻 Разработка

Для разработки используйте:

```bash
npm run dev
```

Backend автоматически перезапускается при изменении файлов (nodemon).
Frontend использует Vite с HMR (Hot Module Replacement).

---

**Система учета оборудования университета** - современное решение для управления материальными ресурсами образовательного учреждения.
