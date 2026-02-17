# Backend Dockerfile (Production)
FROM node:18.17-alpine3.18 AS builder

# Устанавливаем зависимости для Puppeteer
RUN apk add --no-cache \
    chromium \
    nss \
    freetype \
    harfbuzz \
    ca-certificates \
    ttf-freefont

# Указываем Puppeteer использовать установленный Chromium
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

WORKDIR /app

# Копируем package files
COPY package*.json ./
COPY prisma ./prisma/

# Устанавливаем ВСЕ зависимости включая dev для сборки TypeScript
RUN npm ci

# Копируем исходный код
COPY . .

# Генерируем Prisma Client с правильными правами
RUN npx prisma generate

# Собираем TypeScript
RUN npm run build

# Production stage
FROM node:18.17-alpine3.18

# Устанавливаем зависимости для Puppeteer
RUN apk add --no-cache \
    chromium \
    nss \
    freetype \
    harfbuzz \
    ca-certificates \
    ttf-freefont \
    dumb-init

# Указываем Puppeteer использовать установленный Chromium
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser
ENV NODE_ENV=production

# Настройка путей для контейнера
ENV PROJECT_ROOT=/app
ENV SERVER_ROOT=/app
ENV UPLOADS_DIR=/app/uploads
ENV TEMPLATES_DIR=/app/templates
ENV LOGS_DIR=/app/logs

WORKDIR /app

# Копируем node_modules и build из builder
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/templates ./templates
COPY --from=builder /app/package*.json ./

# Создаем директорию для загрузок и исправляем права
RUN mkdir -p uploads/equipment logs && \
    chown -R node:node uploads logs node_modules prisma

# Используем непривилегированного пользователя
USER node

# Открываем порт
EXPOSE 5000

# Используем dumb-init для правильной обработки сигналов
ENTRYPOINT ["dumb-init", "--"]

# Запускаем приложение
CMD ["node", "dist/index.js"]
