import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../index';
import { validateBody } from '../middleware/validate.middleware';
import { z } from 'zod';

const router = Router();
const isTwoFactorFeatureEnabled = process.env.TWO_FACTOR_ENABLED === 'true';

const authLoginSchema = z.object({
  email: z.string().email('Некорректный email'),
  password: z.string().min(1, 'Пароль обязателен'),
});

// Helper: build user response with permissions
function buildUserResponse(user: any) {
  const base: any = {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    middleName: user.middleName || null,
    role: user.role,
    position: user.position || null,
    isActive: user.isActive,
  };
  if (user.role === 'ADMIN') {
    base.permissions = {
      allowedActTypes: ['TRANSFER', 'RETURN', 'WRITE_OFF', 'REPAIR'],
      allowedDepartments: [],
      canAddEquipment: true,
      canAddEmployee: true,
      canEditActs: true,
      canDeleteActs: true,
      canExportActs: true,
    };
  } else {
    base.permissions = {
      allowedActTypes: user.allowedActTypes ? JSON.parse(user.allowedActTypes) : [],
      allowedDepartments: user.allowedDepartments ? JSON.parse(user.allowedDepartments) : [],
      canAddEquipment: user.canAddEquipment ?? false,
      canAddEmployee: user.canAddEmployee ?? false,
      canEditActs: user.canEditActs ?? false,
      canDeleteActs: user.canDeleteActs ?? false,
      canExportActs: user.canExportActs ?? false,
    };
  }
  return base;
}

// Вход
router.post('/login', (req, res, next) => {
  console.log('📥 Login attempt:', { body: req.body, headers: req.headers['content-type'] });
  next();
}, validateBody(authLoginSchema), async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(400).json({ error: 'Неверные учетные данные' });
    }

    // Check if account is active
    if (!user.isActive) {
      return res.status(403).json({ error: 'Учетная запись деактивирована. Обратитесь к администратору.' });
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(400).json({ error: 'Неверные учетные данные' });
    }

    // --- 2FA check ---
    if (isTwoFactorFeatureEnabled && user.twoFactorEnabled) {
      return res.json({
        requiresTwoFactor: true,
        userId: user.id,
      });
    }

    const token = jwt.sign(
      { userId: user.id, role: user.role },
      process.env.JWT_SECRET!,
      { expiresIn: '7d' }
    );

    res.json({
      user: buildUserResponse(user),
      token,
    });
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при входе' });
  }
});

// GET /api/auth/me — get current user info (for refreshing permissions)
router.get('/me', async (req, res) => {
  try {
    const authHeader = req.headers.authorization?.split(' ')[1];
    if (!authHeader) {
      return res.status(401).json({ error: 'Токен не предоставлен' });
    }

    const decoded = jwt.verify(authHeader, process.env.JWT_SECRET!) as any;
    const user = await prisma.user.findUnique({ where: { id: decoded.userId } });

    if (!user) {
      return res.status(401).json({ error: 'Пользователь не найден' });
    }

    if (!user.isActive) {
      return res.status(403).json({ error: 'Учетная запись деактивирована' });
    }

    res.json({ user: buildUserResponse(user) });
  } catch (error) {
    return res.status(401).json({ error: 'Недействительный токен' });
  }
});

export default router;
export { buildUserResponse };
