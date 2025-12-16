# ⚡ ONE-CLICK SETUP

## 🚀 Установка за 30 секунд на ЛЮБОЙ компьютер

### Windows
1. Скачайте проект
2. **Двойной клик** на `SETUP.bat` (запустить как администратор)
3. Ждите 5-10 минут
4. Готово! → http://localhost:3000

### Linux/macOS
1. Скачайте проект  
2. Выполните: `chmod +x SETUP.sh && ./SETUP.sh`
3. Ждите 5-10 минут
4. Готово! → http://localhost:3000

### Данные для входа:
- **Email:** admin@university.com
- **Пароль:** admin123

---

## 🎯 Что устанавливается автоматически:

✅ **Docker Desktop** (если не установлен)  
✅ **Git** (если не установлен)  
✅ **Все зависимости проекта**  
✅ **База данных PostgreSQL**  
✅ **Backend API на Node.js**  
✅ **Frontend на React**  
✅ **Настройки безопасности**  
✅ **SSL сертификаты**  
✅ **Первоначальные данные**

## 📱 Результат:

```
🌐 Frontend:  http://localhost:3000
⚙️  API:      http://localhost:5000
🗄️  Database: PostgreSQL (в контейнере)
📊 Health:    http://localhost:5000/api/health
```

---

## 🔧 Управление после установки:

### В Windows:
```cmd
cd C:\EquipmentSystem\esil_11

docker compose up -d     # Запустить
docker compose down      # Остановить  
docker compose logs -f   # Посмотреть логи
```

### В Linux/macOS:
```bash
cd ~/EquipmentSystem/esil_11

docker compose up -d     # Запустить
docker compose down      # Остановить
docker compose logs -f   # Посмотреть логи
```

---

## 🆘 Если что-то пошло не так:

### Полный сброс системы:
```bash
docker compose down --volumes --remove-orphans
docker compose up -d --build
```

### Обновление до новой версии:
```bash
git pull origin main
docker compose up -d --build
```

### Backup базы данных:
```bash
docker compose exec db pg_dump -U equipment_user equipment_db > backup.sql
```

---

## 🌟 Особенности установки:

### 🔐 Безопасность из коробки:
- Автогенерация 64-символьного JWT_SECRET
- Helmet.js защита от XSS и clickjacking  
- Rate limiting против DDoS атак
- CORS настройки для production
- Безопасные пароли БД

### 📦 Zero Configuration:
- Никаких ручных настроек
- Автоматический поиск свободных портов
- Самодиагностика проблем
- Автоматическое восстановление после сбоев

### 🚀 Production Ready:
- Multi-stage Docker builds
- Health checks и monitoring
- Structured logging (Winston)
- Graceful shutdown handling
- Volume persistence

---

## 📋 Системные требования:

**Минимальные:**
- RAM: 4GB
- Диск: 2GB 
- Интернет: для скачивания образов

**Поддерживаемые ОС:**
- Windows 10/11
- Ubuntu 18.04+
- Debian 10+
- CentOS 7+
- macOS 10.14+

---

## 🎉 После установки доступно:

### Основные функции:
- ✅ Учет оборудования (ноутбуки, ПК, принтеры)
- ✅ Управление сотрудниками
- ✅ Акты передачи оборудования
- ✅ История перемещений
- ✅ Импорт/экспорт Excel
- ✅ Генерация Word документов
- ✅ AI помощник для поиска

### Административные возможности:
- ✅ Создание пользователей
- ✅ Настройка прав доступа
- ✅ Просмотр логов системы
- ✅ Backup и восстановление
- ✅ Мониторинг производительности

---

**💡 Совет:** После первого запуска добавьте проект в автозагрузку системы для автоматического старта

---

# 👨‍💻 Для разработчиков

<details>
<summary>Развернуть инструкции по локальной разработке</summary>

## Локальная установка без Docker:

### Требования:
- Node.js 18+ LTS
- PostgreSQL 14+
- Git

### Установка:
```bash
git clone <your-repo>
cd esil_11
npm run install:all
cp server/.env.example server/.env
# Отредактируйте server/.env с настройками PostgreSQL
cd server && npm run prisma:migrate
npm run seed
cd .. && npm run dev
```

### Полезные команды:
```bash
npm run dev           # Запуск dev серверов
npm run build         # Сборка production
npm run server:dev    # Только backend  
npm run client:dev    # Только frontend
npm run prisma:studio # Database admin UI
```

</details>

---

**🚀 Готово к использованию за 1 команду на любом компьютере!**