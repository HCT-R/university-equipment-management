import winston from 'winston';
import path from 'path';
import fs from 'fs';
import { PATHS } from './paths';

// Используем конфигурированную директорию логов
const logsDir = PATHS.logs;

// В Docker/production используем только console logging
const isDocker = process.env.NODE_ENV === 'production' || process.env.DOCKER === 'true';

// Проверяем, можем ли мы писать в директорию логов (только для dev)
let canWriteToLogs = false;
if (!isDocker) {
  try {
    if (!fs.existsSync(logsDir)) {
      fs.mkdirSync(logsDir, { recursive: true });
    }
    fs.accessSync(logsDir, fs.constants.W_OK);
    canWriteToLogs = true;
  } catch (e) {
    console.warn(`Cannot write to logs directory ${logsDir}, using console-only logging`);
  }
}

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
} else {
  // Console транспорт для production в Docker
  transports.push(
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      )
    })
  );
}

// File транспорты только если есть права на запись
if (canWriteToLogs) {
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
}

// Создание exception/rejection handlers - только для development
const exceptionHandlers: winston.transport[] = [];
const rejectionHandlers: winston.transport[] = [];

if (canWriteToLogs && !isDocker) {
  exceptionHandlers.push(
    new winston.transports.File({
      filename: path.join(logsDir, 'exceptions.log'),
      format: logFormat
    })
  );
  rejectionHandlers.push(
    new winston.transports.File({
      filename: path.join(logsDir, 'rejections.log'),
      format: logFormat
    })
  );
}

// Создание основного логгера
const loggerOptions: winston.LoggerOptions = {
  level: process.env.LOG_LEVEL || 'info',
  format: logFormat,
  transports,
  exitOnError: false
};

// Добавляем exception/rejection handlers только если они есть
if (exceptionHandlers.length > 0) {
  loggerOptions.exceptionHandlers = exceptionHandlers;
}
if (rejectionHandlers.length > 0) {
  loggerOptions.rejectionHandlers = rejectionHandlers;
}

const logger = winston.createLogger(loggerOptions);

// HTTP транспорты
const httpTransports: winston.transport[] = [];
if (canWriteToLogs) {
  httpTransports.push(
    new winston.transports.File({
      filename: path.join(logsDir, 'access.log')
    })
  );
} else {
  httpTransports.push(
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      )
    })
  );
}

// Специальный логгер для HTTP запросов
export const httpLogger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: httpTransports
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