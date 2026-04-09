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
import userRoutes from './routes/user.routes';
import twofaRoutes from './routes/twofa.routes'; // Включено обратно с заглушками
import logger, { httpLoggingMiddleware } from './utils/logger';
import { sanitizeMiddleware } from './middleware/sanitize.middleware';
import { PATHS, validatePaths } from './utils/paths';
import { initSentry, setupSentryErrorHandler } from './utils/sentry';
import { metricsMiddleware, metricsHandler } from './utils/metrics';

dotenv.config();

// Initialize Sentry BEFORE creating Express app (captures startup errors)
initSentry();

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
  max: 5000, // максимум 5000 запросов с одного IP за window
  message: {
    error: 'Too many requests from this IP, please try again later.',
    code: 'RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true, // Возвращать rate limit info в `RateLimit-*` headers
  legacyHeaders: false, // Отключить `X-RateLimit-*` headers
  skip: (req) => {
    // Пропускаем rate limiting для localhost в development
    if (process.env.NODE_ENV !== 'production') {
      return true;
    }
    return false;
  }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 минут
  max: 50, // максимум 50 попыток входа с одного IP за window
  message: {
    error: 'Too many login attempts, please try again later.',
    code: 'AUTH_RATE_LIMIT_EXCEEDED'
  },
  skipSuccessfulRequests: true,
  skip: (req) => {
    if (process.env.NODE_ENV !== 'production') {
      return true;
    }
    return false;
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

// Prometheus metrics middleware (before routes)
app.use(metricsMiddleware);

// Input sanitization — defense-in-depth against SQL/XSS/command injection
app.use('/api', sanitizeMiddleware);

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
app.use('/api/users', userRoutes);
app.use('/api/2fa', twofaRoutes); // Включено обратно с заглушками

// Backwards compatibility routes (direct /login, /register)
app.use('/', authRoutes);

// Health check — lightweight liveness probe
app.get('/api/health', (_req, res) => {
  if (isShuttingDown) {
    return res.status(503).json({ status: 'shutting_down' });
  }
  res.json({ status: 'ok', uptime: process.uptime() });
});

// Readiness check — verifies DB connectivity
app.get('/api/health/ready', async (_req, res) => {
  if (isShuttingDown) {
    return res.status(503).json({ status: 'shutting_down' });
  }
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error('DB health check timeout (3 s)')), 3000)
  );
  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      timeout,
    ]);
    res.json({ status: 'ok', db: 'connected', uptime: process.uptime() });
  } catch (err: any) {
    logger.error('Readiness check failed', { error: err.message });
    res.status(503).json({ status: 'unavailable', db: 'disconnected', error: err.message });
  }
});

// Prometheus metrics endpoint (should not be exposed publicly — keep behind firewall)
app.get('/metrics', metricsHandler);

// Sentry error handler (must be BEFORE custom error handler)
setupSentryErrorHandler(app);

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

// ---------------------------------------------------------------------------
// Graceful Shutdown
// ---------------------------------------------------------------------------
const SHUTDOWN_TIMEOUT_MS = parseInt(process.env.SHUTDOWN_TIMEOUT_MS || '15000', 10);
let isShuttingDown = false;

async function gracefulShutdown(signal: string) {
  if (isShuttingDown) {
    logger.warn(`Duplicate ${signal} received — shutdown already in progress`);
    return;
  }
  isShuttingDown = true;

  logger.info(`🛑 ${signal} received — starting graceful shutdown`, { signal, pid: process.pid });

  // 1. Stop accepting new connections
  if (server) {
    server.close((err) => {
      if (err) {
        logger.error('Error closing HTTP server:', { error: err.message });
      } else {
        logger.info('✅ HTTP server closed — no new connections accepted');
      }
    });
  }

  // 2. Disconnect Prisma (drain pool)
  try {
    await prisma.$disconnect();
    logger.info('✅ Database connections closed');
  } catch (err: any) {
    logger.error('Error disconnecting Prisma:', { error: err.message });
  }

  logger.info('✅ Graceful shutdown complete');
  process.exit(0);
}

// Force-kill if graceful shutdown takes too long
function forceShutdown(signal: string) {
  setTimeout(() => {
    logger.error(`⚠️ Forced shutdown after ${SHUTDOWN_TIMEOUT_MS}ms timeout (${signal})`);
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS).unref(); // .unref() so timer doesn't keep event loop alive
}

// Register both SIGTERM (Docker stop) and SIGINT (Ctrl-C)
for (const sig of ['SIGTERM', 'SIGINT'] as const) {
  process.on(sig, () => {
    forceShutdown(sig);
    gracefulShutdown(sig);
  });
}

// ---------------------------------------------------------------------------
// Unhandled errors
// ---------------------------------------------------------------------------
process.on('unhandledRejection', (reason: any) => {
  logger.error('Unhandled Promise Rejection:', { reason: String(reason) });
});

process.on('uncaughtException', (error: Error) => {
  logger.error('Uncaught Exception:', {
    error: error.message,
    stack: error.stack
  });
  // Give Winston time to flush, then exit
  setTimeout(() => process.exit(1), 1000).unref();
});

// ---------------------------------------------------------------------------
// Start server (skip when imported for testing)
// ---------------------------------------------------------------------------
let server: ReturnType<typeof app.listen> | undefined;

if (process.env.NODE_ENV !== 'test') {
  server = app.listen(PORT, () => {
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
}

// Expose for external use (health checks, tests)
export { prisma, app, server };
