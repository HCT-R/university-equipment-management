import { Router, Request, Response } from 'express';

// Временно отключены otplib импорты из-за ESM/CommonJS конфликта
// import { generateSecret, generateURI, verifySync } from 'otplib';

import * as QRCode from 'qrcode';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { prisma } from '../index';
import { authMiddleware } from '../middleware/auth.middleware';
import logger from '../utils/logger';

const router = Router();

/**
 * POST /api/2fa/setup
 * Generate TOTP secret + QR code. Does NOT enable 2FA yet.
 * TEMPORARILY DISABLED - Returns error message
 */
router.post('/setup', authMiddleware, async (req: Request, res: Response) => {
  res.status(503).json({ error: '2FA functionality temporarily disabled due to system maintenance' });
});

/**
 * POST /api/2fa/verify
 * Verify TOTP token and enable 2FA. Returns backup codes.
 * TEMPORARILY DISABLED - Returns error message
 */
router.post('/verify', authMiddleware, async (req: Request, res: Response) => {
  res.status(503).json({ error: '2FA functionality temporarily disabled due to system maintenance' });
});

/**
 * POST /api/2fa/validate
 * Validate a TOTP or backup code during login.
 * TEMPORARILY DISABLED - Returns error message
 */
router.post('/validate', async (req: Request, res: Response) => {
  res.status(503).json({ error: '2FA functionality temporarily disabled due to system maintenance' });
});

/**
 * POST /api/2fa/disable
 * Disable 2FA (requires current TOTP token).
 * TEMPORARILY DISABLED - Returns error message
 */
router.post('/disable', authMiddleware, async (req: Request, res: Response) => {
  res.status(503).json({ error: '2FA functionality temporarily disabled due to system maintenance' });
});

/**
 * GET /api/2fa/status
 * Check if current user has 2FA enabled.
 * Returns false for now since 2FA is temporarily disabled
 */
router.get('/status', authMiddleware, async (req: Request, res: Response) => {
  res.json({ enabled: false, message: '2FA temporarily disabled' });
});

export default router;