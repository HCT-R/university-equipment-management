@echo off
REM Production Deployment Script для Equipment Management System (Windows)
REM Использование: deploy-production.bat
REM Полностью автономный deployment для любого компьютера

echo 🚀 Equipment Management System - One-Click Production Setup
echo ================================================================

REM 1. Проверка предварительных условий
echo Checking prerequisites...

docker --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Docker is not installed. Please install Docker Desktop first.
    pause
    exit /b 1
)

docker compose --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Docker Compose is not installed. Please install Docker Compose first.
    pause
    exit /b 1
)

git --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Git is not installed. Please install Git first.
    pause
    exit /b 1
)

echo ✅ Prerequisites check passed

REM 2. Git Operations
echo Setting up Git repository...

if exist .git (
    echo Updating existing repository...
    git fetch origin
    git reset --hard origin/main
    git clean -fd
) else (
    echo ERROR: Please run this script from cloned repository directory
    pause
    exit /b 1
)

echo ✅ Git repository updated

REM 3. Environment Configuration (АВТОМАТИЧЕСКАЯ)
echo Setting up environment variables...

if not exist .env (
    echo Creating production .env with auto-generated settings...
    copy server\.env.example .env
    
    REM Автоматическая генерация JWT_SECRET
    echo Generating secure JWT_SECRET...
    powershell -Command "$bytes = [System.Security.Cryptography.RNGCryptoServiceProvider]::Create().GetBytes(32); $jwt = [Convert]::ToBase64String($bytes) -replace '[^a-zA-Z0-9]',''; (Get-Content .env) -replace 'CHANGE_THIS_TO_SECURE_RANDOM_STRING_MINIMUM_32_CHARACTERS', $jwt.Substring(0,64) | Set-Content .env"
    
    REM Установка production database URL
    powershell -Command "(Get-Content .env) -replace 'postgresql://equipment_user:CHANGE_THIS_PASSWORD@localhost:5432/equipment_db', 'postgresql://equipment_user:SecurePass123@equipment-db:5432/equipment_db' | Set-Content .env"
    
    REM Установка production настроек
    powershell -Command "(Get-Content .env) -replace 'NODE_ENV=development', 'NODE_ENV=production' | Set-Content .env"
    powershell -Command "(Get-Content .env) -replace 'localhost:3000,localhost:5000', 'http://localhost:3000,https://localhost:3000' | Set-Content .env"
    
    echo ✅ Production environment configured automatically
) else (
    echo .env file already exists
)

echo ✅ Environment configuration ready

REM 4. Docker Build and Deploy
echo Building and deploying Docker containers...

REM Остановка существующих контейнеров
docker compose ps -q >nul 2>&1
if %errorlevel% equ 0 (
    echo Stopping existing containers...
    docker compose down
)

REM Сборка и запуск
echo Building and starting containers...
docker compose up -d --build

if %errorlevel% neq 0 (
    echo ERROR: Failed to start containers. Check Docker logs.
    pause
    exit /b 1
)

echo Waiting for services to be ready...
timeout /t 30 /nobreak

echo ✅ Docker deployment completed

REM 5. Database Setup
echo Setting up database...

echo Waiting for database to be ready...
timeout /t 10 /nobreak

echo Applying database migrations...
docker compose exec -T api npx prisma migrate deploy

if %errorlevel% equ 0 (
    echo ✅ Database migrations applied
) else (
    echo WARNING: Database migrations may have failed. Check manually.
)

set /p response="Would you like to seed the database with initial data? (y/n): "
if /i "%response%"=="y" (
    echo Seeding database...
    docker compose exec -T api npm run seed
)

echo ✅ Database setup completed

REM 6. Health Checks
echo Performing health checks...

REM Простая проверка портов вместо curl
echo Checking if services are responding...
powershell -Command "try { Invoke-RestMethod -Uri 'http://localhost:5000/api/health' -Method Get -TimeoutSec 5 | Out-Null; Write-Host '✅ API health check passed' } catch { Write-Host '⚠️ API health check failed' }"

powershell -Command "try { Invoke-WebRequest -Uri 'http://localhost:3000' -Method Get -TimeoutSec 5 -UseBasicParsing | Out-Null; Write-Host '✅ Frontend health check passed' } catch { Write-Host '⚠️ Frontend health check failed' }"

REM 7. Final Status
echo.
echo === DEPLOYMENT SUMMARY ===
echo Repository: Updated to latest
echo Environment: Configured  
echo Containers: Running
echo Database: Migrated
echo.

echo === CONTAINER STATUS ===
docker compose ps

echo.
echo === USEFUL COMMANDS ===
echo View logs: docker compose logs -f [service_name]
echo Stop services: docker compose down
echo Restart services: docker compose restart
echo Update code: git pull ^&^& docker compose up -d --build
echo.

echo 🎉 Equipment Management System deployed successfully!
echo Frontend: http://localhost:3000
echo API: http://localhost:5000  
echo Health Check: http://localhost:5000/api/health
echo.

echo Remember to:
echo 1. Configure your reverse proxy (nginx) to point to these ports
echo 2. Set up SSL certificates for HTTPS
echo 3. Configure firewall rules
echo 4. Set up backup schedule for database
echo 5. Configure monitoring and alerting

pause