# Система учета оборудования университета

Полнофункциональное веб-приложение для внутреннего учета оборудования университета с поддержкой импорта/экспорта Excel и генерацией документов Word.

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

```bash
cd server
npm run prisma:migrate
```

### 5. (Опционально) Создание первого пользователя

Создайте первого администратора через API или используйте Prisma Studio:

```bash
cd server
npm run prisma:studio
```

Или отправьте POST запрос на `/api/auth/register`:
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

#### Production сборка

```bash
npm run build
npm run server:start
```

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
