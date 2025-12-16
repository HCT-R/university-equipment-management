#!/bin/bash

# ONE-CLICK SETUP для Equipment Management System
# Полностью автономная установка на любой Linux/macOS системе

cat << "EOF"
╔══════════════════════════════════════════════════════════════╗
║          Equipment Management System                          ║  
║               ONE-CLICK SETUP                                 ║
║        Полностью автоматическая установка                     ║
╚══════════════════════════════════════════════════════════════╝
EOF

set -e  # Остановить при ошибке

# Цвета для вывода
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
NC='\033[0m' # No Color

log() {
    echo -e "${GREEN}[$(date +'%H:%M:%S')] $1${NC}"
}

warn() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

error() {
    echo -e "${RED}❌ $1${NC}"
    exit 1
}

info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

# Определение OS
if [[ "$OSTYPE" == "linux-gnu"* ]]; then
    OS="linux"
    DISTRO=$(lsb_release -si 2>/dev/null || echo "Unknown")
elif [[ "$OSTYPE" == "darwin"* ]]; then
    OS="macos"
    DISTRO="macOS"
else
    error "Неподдерживаемая операционная система: $OSTYPE"
fi

log "[1/8] Checking system requirements..."
info "OS: $DISTRO"

# Проверка и установка Docker
log "[2/8] Installing Docker..."
if ! command -v docker &> /dev/null; then
    warn "Docker не установлен. Устанавливаем..."
    
    if [[ $OS == "linux" ]]; then
        # Ubuntu/Debian
        if command -v apt &> /dev/null; then
            sudo apt update
            sudo apt install -y apt-transport-https ca-certificates curl software-properties-common
            curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo apt-key add -
            sudo add-apt-repository "deb [arch=amd64] https://download.docker.com/linux/ubuntu $(lsb_release -cs) stable"
            sudo apt update
            sudo apt install -y docker-ce docker-compose-plugin
            sudo systemctl enable docker
            sudo systemctl start docker
            sudo usermod -aG docker $USER
        # CentOS/RHEL
        elif command -v yum &> /dev/null; then
            sudo yum install -y yum-utils
            sudo yum-config-manager --add-repo https://download.docker.com/linux/centos/docker-ce.repo
            sudo yum install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
            sudo systemctl enable docker
            sudo systemctl start docker
            sudo usermod -aG docker $USER
        fi
    elif [[ $OS == "macos" ]]; then
        if command -v brew &> /dev/null; then
            brew install --cask docker
            warn "Запустите Docker Desktop после установки и перезапустите скрипт"
            exit 1
        else
            warn "Установите Homebrew или Docker Desktop вручную"
            open "https://docs.docker.com/desktop/mac/install/"
            exit 1
        fi
    fi
    
    log "✅ Docker установлен"
    warn "Возможно потребуется перелогин для применения прав docker group"
else
    log "✅ Docker уже установлен"
fi

# Проверка Docker Compose
if ! docker compose version &> /dev/null; then
    if ! docker-compose --version &> /dev/null; then
        error "Docker Compose не найден"
    fi
fi

# Проверка Git
log "[3/8] Checking Git..."
if ! command -v git &> /dev/null; then
    warn "Git не установлен. Устанавливаем..."
    
    if [[ $OS == "linux" ]]; then
        if command -v apt &> /dev/null; then
            sudo apt install -y git
        elif command -v yum &> /dev/null; then
            sudo yum install -y git
        fi
    elif [[ $OS == "macos" ]]; then
        if command -v brew &> /dev/null; then
            brew install git
        else
            error "Установите Homebrew или Git вручную"
        fi
    fi
    
    log "✅ Git установлен"
else
    log "✅ Git уже установлен"
fi

# Настройка проектной директории
log "[4/8] Setting up project directory..."
PROJECT_DIR="$HOME/EquipmentSystem"

if [ ! -d "$PROJECT_DIR" ]; then
    mkdir -p "$PROJECT_DIR"
    log "✅ Создана директория $PROJECT_DIR"
fi

cd "$PROJECT_DIR"

# Клонирование/обновление проекта
log "[5/8] Getting latest code..."
if [ -d "esil_11/.git" ]; then
    log "🔄 Обновление существующего проекта..."
    cd esil_11
    git fetch origin
    git reset --hard origin/main
    git clean -fd
else
    log "📥 Клонирование проекта..."
    # Замените URL на ваш реальный репозиторий
    if ! git clone https://github.com/YourUsername/esil_11.git; then
        warn "Не удалось клонировать из Git. Копируем текущую директорию..."
        if [ -f "../SETUP.sh" ]; then
            cp -r "$(dirname "$0")" esil_11
            cd esil_11
        else
            error "Исходный код не найден"
        fi
    else
        cd esil_11
    fi
fi

log "[6/8] Configuring environment..."
# Создание production .env
if [ -f ".env.production" ]; then
    cp .env.production .env
else
    cp server/.env.example .env
fi

# Генерация безопасных credentials
log "Generating secure credentials..."
JWT_SECRET=$(openssl rand -base64 48 | tr -d "=+/" | cut -c1-64)
DB_PASSWORD=$(openssl rand -base64 16 | tr -d "=+/" | cut -c1-16)

# Обновление .env
sed -i.bak "s/AUTO_GENERATED_SECURE_JWT_TOKEN_WILL_BE_REPLACED_BY_SCRIPT/$JWT_SECRET/g" .env
sed -i.bak "s/SecurePass123/$DB_PASSWORD/g" .env
rm .env.bak 2>/dev/null || true

log "✅ Environment configured"

# Запуск Docker
log "[7/8] Starting Docker services..."
if ! docker info &> /dev/null; then
    warn "Docker daemon не запущен. Пытаемся запустить..."
    if [[ $OS == "linux" ]]; then
        sudo systemctl start docker
        sleep 5
    elif [[ $OS == "macos" ]]; then
        open -a Docker
        warn "Запустите Docker Desktop и перезапустите скрипт"
        exit 1
    fi
fi

# Остановка существующих контейнеров
docker compose down --remove-orphans 2>/dev/null || true

log "[8/8] Building and deploying application..."
log "🔨 Building containers (это может занять несколько минут)..."

if docker compose up -d --build; then
    log "⏳ Waiting for services to start..."
    sleep 45
    
    log "🗄️  Setting up database..."
    if docker compose exec -T api npx prisma migrate deploy; then
        log "✅ Database migrations applied"
        
        log "👤 Creating admin user..."
        docker compose exec -T api npm run seed || warn "Seed data setup failed"
    else
        warn "Database setup may have issues, but continuing..."
    fi
else
    error "Failed to build containers. Check logs: docker compose logs"
fi

# Финальная проверка
log "🔍 Final system check..."
sleep 10

# Health checks
if curl -f -s http://localhost:5000/api/health > /dev/null 2>&1; then
    log "✅ API is running"
else
    warn "❌ API not responding"
fi

if curl -f -s http://localhost:3000 > /dev/null 2>&1; then
    log "✅ Frontend is running"
else
    warn "❌ Frontend not responding"
fi

# Показать результаты
cat << EOF

╔══════════════════════════════════════════════════════════════╗
║                    🎉 SETUP COMPLETE! 🎉                     ║
╚══════════════════════════════════════════════════════════════╝

🌐 Ваше приложение доступно по адресам:
   Frontend:    http://localhost:3000
   API:         http://localhost:5000  
   Health:      http://localhost:5000/api/health

👤 Данные для входа:
   Email:       admin@university.com
   Password:    admin123

📁 Расположение проекта: $PROJECT_DIR/esil_11

⚙️  Управление:
   Остановить:  docker compose down
   Запустить:   docker compose up -d
   Логи:        docker compose logs -f
   Обновить:    git pull && docker compose up -d --build

🆘 В случае проблем:
   - Проверьте логи: docker compose logs
   - Перезапустите: docker compose restart
   - Полный сброс: docker compose down && docker compose up -d --build

EOF

# Автоматически открыть браузер (если возможно)
if command -v xdg-open &> /dev/null; then
    xdg-open http://localhost:3000 &>/dev/null &
elif command -v open &> /dev/null; then
    open http://localhost:3000 &>/dev/null &
fi

log "✨ Equipment Management System готов к использованию!"