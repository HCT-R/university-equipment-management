import winston from 'winston';
import path from 'path';
import { PATHS } from './paths';

// Используем конфигурированную директорию логов
const logsDir = PATHS.logs;

// Конфигурация форматирования логов
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.json(),
  winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
    let log = `${timestamp} [${level.toUpperCase()}]: ${message}`;
    
    // Добавляем stack trace для ошибок
    if (stack) {
      log += `\n${stack}`;
    }
    
    // Добавляем дополнительные метаданные
    if (Object.keys(meta).length > 0) {
      log += `\n${JSON.stringify(meta, null, 2)}`;
    }
    
    return log;
  })
);

// Конфигурация транспортов в зависимости от окружения
const transports: winston.transport[] = [];

// Console транспорт для development
if (process.env.NODE_ENV !== 'production') {
  transports.push(
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple(),
        winston.format.printf(({ timestamp, level, message }) => 
          `${timestamp} [${level}]: ${message}`
        )
      )
    })
  );
}

// File транспорты для production и важных логов
transports.push(
  // Все логи
  new winston.transports.File({
    filename: path.join(logsDir, 'app.log'),
    format: logFormat,
    maxsize: 5242880, // 5MB
    maxFiles: 5,
    tailable: true
  }),
  
  // Только ошибки
  new winston.transports.File({
    filename: path.join(logsDir, 'error.log'),
    level: 'error',
    format: logFormat,
    maxsize: 5242880, // 5MB
    maxFiles: 5,
    tailable: true
  }),
  
  // HTTP запросы (access log)
  new winston.transports.File({
    filename: path.join(logsDir, 'access.log'),
    format: logFormat,
    maxsize: 10485760, // 10MB
    maxFiles: 3,
    tailable: true
  })
);

// Создание основного логгера
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: logFormat,
  transports,
  
  // Обработка неперехваченных исключений
  exceptionHandlers: [
    new winston.transports.File({
      filename: path.join(logsDir, 'exceptions.log'),
      format: logFormat
    })
  ],
  
  // Обработка неперехваченных Promise rejections
  rejectionHandlers: [
    new winston.transports.File({
      filename: path.join(logsDir, 'rejections.log'),
      format: logFormat
    })
  ],
  
  exitOnError: false
});

// Специальный логгер для HTTP запросов
export const httpLogger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({
      filename: path.join(logsDir, 'access.log')
    })
  ]
});

// Middleware для логирования HTTP запросов
export const httpLoggingMiddleware = (req: any, res: any, next: any) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    const logData = {
      method: req.method,
      url: req.url,
      status: res.statusCode,
      duration: `${duration}ms`,
      ip: req.ip || req.connection.remoteAddress,
      userAgent: req.get('User-Agent'),
      timestamp: new Date().toISOString()
    };
    
    if (res.statusCode >= 400) {
      httpLogger.warn('HTTP Request', logData);
    } else {
      httpLogger.info('HTTP Request', logData);
    }
  });
  
  next();
};

// Экспорт основного логгера
export default logger;

// Утилиты для совместимости с console.log
export const log = {
  debug: (message: string, meta?: any) => logger.debug(message, meta),
  info: (message: string, meta?: any) => logger.info(message, meta),
  warn: (message: string, meta?: any) => logger.warn(message, meta),
  error: (message: string, meta?: any) => logger.error(message, meta),
  
  // Для постепенной миграции от console.log
  console: (level: 'debug' | 'info' | 'warn' | 'error', ...args: any[]) => {
    const message = args.join(' ');
    logger[level](message);
  }
};