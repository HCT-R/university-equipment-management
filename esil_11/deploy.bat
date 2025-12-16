@echo off
REM Production Deployment Script for Windows
REM Запуск проекта с помощью Docker Compose

echo Starting Production Deployment...

REM Проверка наличия .env
if not exist .env (
    echo Error: .env file not found!
    echo Please copy .env.example to .env and configure it:
    echo    copy .env.example .env
    echo    notepad .env
    exit /b 1
)

REM Остановка существующих контейнеров
echo Stopping existing containers...
docker-compose down

REM Сборка образов
echo Building Docker images...
docker-compose build

REM Запуск контейнеров
echo Starting containers...
docker-compose up -d

REM Ожидание запуска БД
echo Waiting for database to be ready...
timeout /t 10 /nobreak > nul

REM Применение миграций
echo Running database migrations...
docker-compose exec -T api npx prisma migrate deploy

REM Проверка статуса
echo.
echo Deployment complete!
echo.
echo Container status:
docker-compose ps
echo.
echo Application is available at:
echo    Frontend: http://localhost
echo    Backend API: http://localhost:5000
echo.
echo Useful commands:
echo    View logs: docker-compose logs -f
echo    Stop: docker-compose down
echo    Restart: docker-compose restart
echo.

pause
