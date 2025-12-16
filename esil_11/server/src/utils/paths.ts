import path from 'path';
import fs from 'fs';

/**
 * Конфигурация путей для кроссплатформенной совместимости
 * Использует переменные окружения и path.resolve для корректной работы в Docker
 */

// Базовая директория проекта
const PROJECT_ROOT = process.env.PROJECT_ROOT || path.resolve(__dirname, '../..');

// Директория сервера
const SERVER_ROOT = process.env.SERVER_ROOT || path.resolve(__dirname, '..');

// Основные директории
export const PATHS = {
  // Корневые директории
  projectRoot: PROJECT_ROOT,
  serverRoot: SERVER_ROOT,
  
  // Директории данных
  uploads: process.env.UPLOADS_DIR || path.resolve(SERVER_ROOT, 'uploads'),
  templates: process.env.TEMPLATES_DIR || path.resolve(SERVER_ROOT, 'templates'),
  logs: process.env.LOGS_DIR || path.resolve(SERVER_ROOT, 'logs'),
  
  // Специфичные директории
  equipmentUploads: process.env.EQUIPMENT_UPLOADS_DIR || path.resolve(SERVER_ROOT, 'uploads', 'equipment'),
  actTemplate: process.env.ACT_TEMPLATE_PATH || path.resolve(SERVER_ROOT, 'templates', 'act-template.docx'),
};

/**
 * Создает директорию если она не существует
 */
export function ensureDirectoryExists(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

/**
 * Инициализация всех необходимых директорий
 */
export function initializePaths(): void {
  // Создаем все необходимые директории
  ensureDirectoryExists(PATHS.uploads);
  ensureDirectoryExists(PATHS.templates);
  ensureDirectoryExists(PATHS.logs);
  ensureDirectoryExists(PATHS.equipmentUploads);
  
  // Проверяем существование критических файлов и создаем если нужно
  if (!fs.existsSync(PATHS.actTemplate)) {
    console.warn(`⚠️  Act template not found at ${PATHS.actTemplate}`);
    console.warn('   Please ensure act-template.docx exists in templates directory');
  }
}

/**
 * Получает безопасный путь к файлу в uploads
 */
export function getUploadPath(filename: string, category: string = ''): string {
  const uploadDir = category ? path.join(PATHS.uploads, category) : PATHS.uploads;
  ensureDirectoryExists(uploadDir);
  return path.resolve(uploadDir, filename);
}

/**
 * Получает безопасный путь к изображению оборудования
 */
export function getEquipmentImagePath(imageUrl: string): string {
  // Извлекаем только имя файла для безопасности
  const filename = path.basename(imageUrl);
  return path.resolve(PATHS.equipmentUploads, filename);
}

/**
 * Получает относительный URL для статических файлов
 */
export function getStaticUrl(filePath: string): string {
  const relativePath = path.relative(PATHS.uploads, filePath);
  return `/uploads/${relativePath.replace(/\\/g, '/')}`;
}

/**
 * Валидация конфигурации путей
 */
export function validatePaths(): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  // Проверяем доступность для записи
  try {
    fs.accessSync(PATHS.uploads, fs.constants.W_OK);
  } catch {
    errors.push(`Uploads directory not writable: ${PATHS.uploads}`);
  }
  
  try {
    fs.accessSync(PATHS.logs, fs.constants.W_OK);
  } catch {
    errors.push(`Logs directory not writable: ${PATHS.logs}`);
  }
  
  // Проверяем существование templates директории
  if (!fs.existsSync(PATHS.templates)) {
    errors.push(`Templates directory not found: ${PATHS.templates}`);
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
}

// Автоматическая инициализация при импорте
initializePaths();