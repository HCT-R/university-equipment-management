@echo off
REM ONE-CLICK SETUP для Equipment Management System
REM Полностью автономная установка на любом Windows компьютере

echo ╔══════════════════════════════════════════════════════════════╗
echo ║          Equipment Management System                          ║  
echo ║               ONE-CLICK SETUP                                 ║
echo ║        Полностью автоматическая установка                     ║
echo ╚══════════════════════════════════════════════════════════════╝
echo.

REM Проверка прав администратора
echo [1/8] Checking system requirements...
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo ⚠️  WARNING: Запустите как администратор для полной установки
    echo Продолжение без прав администратора...
    timeout /t 3 /nobreak >nul
)

REM Проверка и установка необходимых компонентов
echo [2/8] Installing required components...

REM Проверка Docker
docker --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Docker не установлен
    echo 📥 Скачиваем Docker Desktop...
    powershell -Command "Start-Process 'https://desktop.docker.com/win/main/amd64/Docker%20Desktop%20Installer.exe'"
    echo.
    echo ⏳ После установки Docker перезапустите этот скрипт
    pause
    exit /b 1
) else (
    echo ✅ Docker установлен
)

REM Проверка Git
git --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Git не установлен  
    echo 📥 Скачиваем Git...
    powershell -Command "Start-Process 'https://github.com/git-for-windows/git/releases/latest/download/Git-2.43.0-64-bit.exe'"
    echo.
    echo ⏳ После установки Git перезапустите этот скрипт
    pause
    exit /b 1
) else (
    echo ✅ Git установлен
)

echo [3/8] Setting up project directory...
REM Создание рабочей директории
if not exist "C:\EquipmentSystem" (
    mkdir "C:\EquipmentSystem"
    echo ✅ Создана директория C:\EquipmentSystem
)

cd /d "C:\EquipmentSystem"

REM Клонирование или обновление репозитория
echo [4/8] Getting latest code...
if exist "esil_11\.git" (
    echo 🔄 Обновление существующего проекта...
    cd esil_11
    git fetch origin
    git reset --hard origin/main
    git clean -fd
) else (
    echo 📥 Клонирование проекта...
    REM Замените URL на ваш реальный репозиторий
    git clone https://github.com/YourUsername/esil_11.git
    if %errorlevel% neq 0 (
        echo ❌ Не удалось клонировать репозиторий
        echo 💡 Убедитесь что репозиторий доступен или скопируйте файлы вручную
        pause
        exit /b 1
    )
    cd esil_11
)

echo [5/8] Configuring environment...
REM Автоматическое создание .env
copy .env.production .env >nul 2>&1

REM Генерация уникального JWT_SECRET
echo Generating secure credentials...
powershell -Command "$jwt = -join ((1..64) | ForEach {[char]((65..90) + (97..122) + (48..57) | Get-Random)}); (Get-Content .env) -replace 'AUTO_GENERATED_SECURE_JWT_TOKEN_WILL_BE_REPLACED_BY_SCRIPT', $jwt | Set-Content .env"

REM Генерация уникального пароля БД
powershell -Command "$dbpass = -join ((1..16) | ForEach {[char]((65..90) + (97..122) + (48..57) | Get-Random)}); (Get-Content .env) -replace 'SecurePass123', $dbpass | Set-Content .env"

echo ✅ Environment configured

echo [6/8] Starting Docker services...
REM Запуск Docker Desktop если не запущен
docker info >nul 2>&1
if %errorlevel% neq 0 (
    echo 🔄 Starting Docker Desktop...
    start "" "C:\Program Files\Docker\Docker\Docker Desktop.exe"
    echo ⏳ Waiting for Docker to start...
    timeout /t 30 /nobreak
    
    REM Повторная проверка
    docker info >nul 2>&1
    if %errorlevel% neq 0 (
        echo ❌ Docker не запустился
        echo 💡 Запустите Docker Desktop вручную и перезапустите скрипт
        pause
        exit /b 1
    )
)

echo [7/8] Building and deploying application...
REM Остановка существующих контейнеров
docker compose down --remove-orphans >nul 2>&1

REM Сборка и запуск
echo 🔨 Building containers (это может занять несколько минут)...
docker compose up -d --build

if %errorlevel% neq 0 (
    echo ❌ Ошибка при сборке контейнеров
    echo 📋 Просмотрите логи: docker compose logs
    pause
    exit /b 1
)

echo ⏳ Waiting for services to start...
timeout /t 45 /nobreak

echo [8/8] Setting up database...
REM Применение миграций БД
echo 🗄️  Setting up database...
docker compose exec -T api npx prisma migrate deploy
if %errorlevel% equ 0 (
    echo ✅ Database migrations applied
    
    REM Создание начального пользователя
    echo 👤 Creating admin user...
    docker compose exec -T api npm run seed
) else (
    echo ⚠️  Database setup may have issues, but continuing...
)

REM Финальная проверка
echo.
echo 🔍 Final system check...
timeout /t 10 /nobreak

REM Health check
powershell -Command "try { $response = Invoke-RestMethod -Uri 'http://localhost:5000/api/health' -Method Get -TimeoutSec 10; if($response.status -eq 'OK') { Write-Host '✅ API is running' } else { Write-Host '⚠️  API responded but status unclear' } } catch { Write-Host '❌ API not responding' }"

powershell -Command "try { $response = Invoke-WebRequest -Uri 'http://localhost:3000' -Method Get -TimeoutSec 10 -UseBasicParsing; if($response.StatusCode -eq 200) { Write-Host '✅ Frontend is running' } else { Write-Host '⚠️  Frontend status unclear' } } catch { Write-Host '❌ Frontend not responding' }"

REM Показать результаты
echo.
echo ╔══════════════════════════════════════════════════════════════╗
echo ║                    🎉 SETUP COMPLETE! 🎉                     ║
echo ╚══════════════════════════════════════════════════════════════╝
echo.
echo 🌐 Ваше приложение доступно по адресам:
echo    Frontend:    http://localhost:3000
echo    API:         http://localhost:5000  
echo    Health:      http://localhost:5000/api/health
echo.
echo 👤 Данные для входа:
echo    Email:       admin@university.com
echo    Password:    admin123
echo.
echo 📁 Расположение проекта: C:\EquipmentSystem\esil_11
echo.
echo ⚙️  Управление:
echo    Остановить:  docker compose down
echo    Запустить:   docker compose up -d
echo    Логи:        docker compose logs -f
echo    Обновить:    git pull ^&^& docker compose up -d --build
echo.
echo 🆘 В случае проблем:
echo    - Проверьте логи: docker compose logs
echo    - Перезапустите: docker compose restart
echo    - Полный сброс: docker compose down ^&^& docker compose up -d --build
echo.

REM Автоматически открыть браузер
timeout /t 5 /nobreak
echo 🚀 Opening application in browser...
start http://localhost:3000

echo ✨ Equipment Management System готов к использованию!
echo.
pause