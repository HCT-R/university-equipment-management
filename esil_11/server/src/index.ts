import express from 'express';
import cors from 'cors';
import path from 'path';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import authRoutes from './routes/auth.routes';
import employeeRoutes from './routes/employee.routes';
import equipmentRoutes from './routes/equipment.routes';
import actRoutes from './routes/act.routes';
import importExportRoutes from './routes/import-export.routes';
import aiRoutes from './routes/ai.routes';
import backupRoutes from './routes/backup.routes';
import logger, { httpLoggingMiddleware } from './utils/logger';
import { PATHS, validatePaths } from './utils/paths';

dotenv.config();

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 5000;

// Trust proxy для работы за Nginx
app.set('trust proxy', 1);

// Security Middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "blob:", "*"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" },
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 минут
  max: 1000, // максимум 1000 запросов с одного IP за window (увеличено для dev)
  message: {
    error: 'Too many requests from this IP, please try again later.',
    code: 'RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true, // Возвращать rate limit info в `RateLimit-*` headers
  legacyHeaders: false, // Отключить `X-RateLimit-*` headers
  skip: (req) => {
    // Пропускаем rate limiting для localhost в development
    const isLocalhost = req.ip === '127.0.0.1' || req.ip === '::1' || (req.ip?.includes('::ffff:127.0.0.1') || false);
    return (process.env.NODE_ENV !== 'production' && isLocalhost) || false;
  }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 минут
  max: 50, // максимум 50 попыток входа с одного IP за window (увеличено для dev)
  message: {
    error: 'Too many login attempts, please try again later.',
    code: 'AUTH_RATE_LIMIT_EXCEEDED'
  },
  skipSuccessfulRequests: true,
  skip: (req) => {
    // Пропускаем rate limiting для localhost в development
    const isLocalhost = req.ip === '127.0.0.1' || req.ip === '::1' || (req.ip?.includes('::ffff:127.0.0.1') || false);
    return (process.env.NODE_ENV !== 'production' && isLocalhost) || false;
  }
});

// Применяем rate limiting
app.use('/api/', limiter);
app.use('/api/auth/login', authLimiter);

// CORS Configuration
const allowedOrigins = process.env.ALLOWED_ORIGINS 
  ? process.env.ALLOWED_ORIGINS.split(',').map(origin => origin.trim())
  : ['http://localhost:3000', 'http://localhost:5173'];

const corsOptions = {
  origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
    // Разрешаем запросы без origin (например, от мобильных приложений или Postman)
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      logger.warn('CORS blocked request from:', { origin });
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  maxAge: 86400 // 24 часа кэширование preflight
};

// Basic Middleware
app.use(cors(corsOptions));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// HTTP logging
app.use(httpLoggingMiddleware);

// Статическая раздача загруженных файлов
app.use('/uploads', express.static(PATHS.uploads));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/equipment', equipmentRoutes);
app.use('/api/acts', actRoutes);
app.use('/api/import-export', importExportRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/backup', backupRoutes);

// Backwards compatibility routes (direct /login, /register)
app.use('/', authRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server is running' });
});

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error('Unhandled error:', {
    error: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method,
    ip: req.ip
  });
  res.status(500).json({ error: 'Something went wrong!' });
});

// Validate paths before starting server
const pathValidation = validatePaths();
if (!pathValidation.valid) {
  console.warn('⚠️ Path validation warnings:', pathValidation.errors);
  logger.warn('Path validation warnings:', { errors: pathValidation.errors });
} else {
  console.log('✅ Path validation passed');
}

// Start server
app.listen(PORT, () => {
  logger.info(`🚀 Server is running on http://localhost:${PORT}`, {
    port: PORT,
    env: process.env.NODE_ENV || 'development',
    pid: process.pid,
    paths: {
      uploads: PATHS.uploads,
      logs: PATHS.logs,
      templates: PATHS.templates
    }
  });
});

// Graceful shutdown
process.on('SIGINT', async () => {
  logger.info('🛑 Shutting down server gracefully...');
  await prisma.$disconnect();
  logger.info('✅ Database connections closed');
  process.exit(0);
});

// Unhandled promise rejections
process.on('unhandledRejection', (reason: any) => {
  logger.error('Unhandled Promise Rejection:', { reason });
});

// Uncaught exceptions
process.on('uncaughtException', (error: Error) => {
  console.error('❌ UNCAUGHT EXCEPTION:', error);
  console.error('Stack:', error.stack);
  logger.error('Uncaught Exception:', {
    error: error.message,
    stack: error.stack
  });
  process.exit(1);
});

export { prisma };
