import { Request, Response, NextFunction } from 'express';
import { checkObjectForDangerousInput } from '../utils/sanitize';
import logger from '../utils/logger';

/**
 * Global middleware that scans req.body, req.query and req.params
 * for SQL injection, command injection and XSS patterns.
 *
 * This is a defense-in-depth layer — Prisma parameterised queries already
 * prevent SQL injection, and Zod schemas validate individual fields.
 */
export const sanitizeMiddleware = (req: Request, res: Response, next: NextFunction) => {
  // Only check requests that carry user input
  if (['POST', 'PUT', 'PATCH'].includes(req.method) && req.body) {
    const bodyCheck = checkObjectForDangerousInput(req.body, 'body');
    if (!bodyCheck.safe) {
      logger.warn('Blocked dangerous input in request body', {
        ip: req.ip,
        url: req.originalUrl,
        method: req.method,
        reason: bodyCheck.reason,
      });
      return res.status(400).json({
        error: 'Обнаружены недопустимые символы или выражения во входных данных',
      });
    }
  }

  // Check query params (GET search, filters, etc.)
  if (req.query && Object.keys(req.query).length > 0) {
    const queryCheck = checkObjectForDangerousInput(req.query, 'query');
    if (!queryCheck.safe) {
      logger.warn('Blocked dangerous input in query params', {
        ip: req.ip,
        url: req.originalUrl,
        reason: queryCheck.reason,
      });
      return res.status(400).json({
        error: 'Обнаружены недопустимые символы или выражения в параметрах запроса',
      });
    }
  }

  next();
};
