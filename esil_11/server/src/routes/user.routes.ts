import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../index';
import { authMiddleware, adminOnlyMiddleware, AuthRequest } from '../middleware/auth.middleware';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.middleware';
import { buildUserResponse } from './auth.routes';

const router = Router();

router.use(authMiddleware);
router.use(adminOnlyMiddleware);

// --- Validation schemas ---
const createUserSchema = z.object({
  email: z.string().email('Некорректный email'),
  password: z.string().min(6, 'Пароль должен содержать минимум 6 символов'),
  firstName: z.string().min(1, 'Имя обязательно'),
  lastName: z.string().min(1, 'Фамилия обязательна'),
  middleName: z.string().max(100).optional().nullable(),
  role: z.enum(['ADMIN', 'MANAGER', 'USER']).default('MANAGER'),
  position: z.string().max(100, 'Должность слишком длинная').optional().nullable(),
  isActive: z.boolean().default(true),
  allowedActTypes: z.array(z.string()).optional(),
  allowedDepartments: z.array(z.string()).optional(),
  canAddEquipment: z.boolean().default(false),
  canAddEmployee: z.boolean().default(false),
  canEditActs: z.boolean().default(false),
  canDeleteActs: z.boolean().default(false),
  canExportActs: z.boolean().default(false),
});

const updateUserSchema = z.object({
  email: z.string().email('Некорректный email').optional(),
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  middleName: z.string().max(100).optional().nullable(),
  role: z.enum(['ADMIN', 'MANAGER', 'USER']).optional(),
  position: z.string().max(100, 'Должность слишком длинная').optional().nullable(),
  isActive: z.boolean().optional(),
  allowedActTypes: z.array(z.string()).optional().nullable(),
  allowedDepartments: z.array(z.string()).optional().nullable(),
  canAddEquipment: z.boolean().optional(),
  canAddEmployee: z.boolean().optional(),
  canEditActs: z.boolean().optional(),
  canDeleteActs: z.boolean().optional(),
  canExportActs: z.boolean().optional(),
});

const resetPasswordSchema = z.object({
  newPassword: z.string().min(6, 'Пароль должен содержать минимум 6 символов'),
});

// GET /api/users — list all users
router.get('/', async (req: AuthRequest, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        middleName: true,
        role: true,
        position: true,
        isActive: true,
        allowedActTypes: true,
        allowedDepartments: true,
        canAddEquipment: true,
        canAddEmployee: true,
        canEditActs: true,
        canDeleteActs: true,
        canExportActs: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    const result = users.map((u) => ({
      ...u,
      allowedActTypes: u.allowedActTypes ? JSON.parse(u.allowedActTypes) : [],
      allowedDepartments: u.allowedDepartments ? JSON.parse(u.allowedDepartments) : [],
    }));

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при получении списка пользователей' });
  }
});

// GET /api/users/:id — get single user
router.get('/:id', async (req: AuthRequest, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params.id },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        middleName: true,
        role: true,
        position: true,
        isActive: true,
        allowedActTypes: true,
        allowedDepartments: true,
        canAddEquipment: true,
        canAddEmployee: true,
        canEditActs: true,
        canDeleteActs: true,
        canExportActs: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      return res.status(404).json({ error: 'Пользователь не найден' });
    }

    res.json({
      ...user,
      allowedActTypes: user.allowedActTypes ? JSON.parse(user.allowedActTypes) : [],
      allowedDepartments: user.allowedDepartments ? JSON.parse(user.allowedDepartments) : [],
    });
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при получении пользователя' });
  }
});

// POST /api/users — create new user (ADMIN only)
router.post('/', validateBody(createUserSchema), async (req: AuthRequest, res) => {
  try {
    const { email, password, firstName, lastName, middleName, role, position, isActive, allowedActTypes, allowedDepartments, canAddEquipment, canAddEmployee, canEditActs, canDeleteActs, canExportActs } = req.body;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(400).json({ error: 'Пользователь с таким email уже существует' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        firstName,
        lastName,
        middleName: middleName || null,
        role,
        position: position || null,
        isActive: isActive ?? true,
        allowedActTypes: allowedActTypes ? JSON.stringify(allowedActTypes) : null,
        allowedDepartments: allowedDepartments ? JSON.stringify(allowedDepartments) : null,
        canAddEquipment: canAddEquipment ?? false,
        canAddEmployee: canAddEmployee ?? false,
        canEditActs: canEditActs ?? false,
        canDeleteActs: canDeleteActs ?? false,
        canExportActs: canExportActs ?? false,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        middleName: true,
        role: true,
        position: true,
        isActive: true,
        allowedActTypes: true,
        allowedDepartments: true,
        canAddEquipment: true,
        canAddEmployee: true,
        canEditActs: true,
        canDeleteActs: true,
        canExportActs: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    res.status(201).json({
      ...user,
      allowedActTypes: user.allowedActTypes ? JSON.parse(user.allowedActTypes) : [],
      allowedDepartments: user.allowedDepartments ? JSON.parse(user.allowedDepartments) : [],
    });
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при создании пользователя' });
  }
});

// PUT /api/users/:id — update user
router.put('/:id', validateBody(updateUserSchema), async (req: AuthRequest, res) => {
  try {
    const targetId = req.params.id;
    const { email, firstName, lastName, middleName, role, position, isActive, allowedActTypes, allowedDepartments, canAddEquipment, canAddEmployee, canEditActs, canDeleteActs, canExportActs } = req.body;

    const target = await prisma.user.findUnique({ where: { id: targetId } });
    if (!target) {
      return res.status(404).json({ error: 'Пользователь не найден' });
    }

    // Prevent demoting the last ADMIN
    if (target.role === 'ADMIN' && role && role !== 'ADMIN') {
      const adminCount = await prisma.user.count({ where: { role: 'ADMIN', isActive: true } });
      if (adminCount <= 1) {
        return res.status(400).json({ error: 'Нельзя изменить роль последнего активного администратора' });
      }
    }

    // Prevent deactivating the last ADMIN
    if (target.role === 'ADMIN' && isActive === false) {
      const adminCount = await prisma.user.count({ where: { role: 'ADMIN', isActive: true } });
      if (adminCount <= 1) {
        return res.status(400).json({ error: 'Нельзя деактивировать последнего активного администратора' });
      }
    }

    // Check email uniqueness
    if (email && email !== target.email) {
      const emailTaken = await prisma.user.findUnique({ where: { email } });
      if (emailTaken) {
        return res.status(400).json({ error: 'Пользователь с таким email уже существует' });
      }
    }

    const data: any = {};
    if (email !== undefined) data.email = email;
    if (firstName !== undefined) data.firstName = firstName;
    if (lastName !== undefined) data.lastName = lastName;
    if (middleName !== undefined) data.middleName = middleName || null;
    if (role !== undefined) data.role = role;
    if (position !== undefined) data.position = position || null;
    if (isActive !== undefined) data.isActive = isActive;
    if (allowedActTypes !== undefined) data.allowedActTypes = allowedActTypes ? JSON.stringify(allowedActTypes) : null;
    if (allowedDepartments !== undefined) data.allowedDepartments = allowedDepartments ? JSON.stringify(allowedDepartments) : null;
    if (canAddEquipment !== undefined) data.canAddEquipment = canAddEquipment;
    if (canAddEmployee !== undefined) data.canAddEmployee = canAddEmployee;
    if (canEditActs !== undefined) data.canEditActs = canEditActs;
    if (canDeleteActs !== undefined) data.canDeleteActs = canDeleteActs;
    if (canExportActs !== undefined) data.canExportActs = canExportActs;

    const user = await prisma.user.update({
      where: { id: targetId },
      data,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        middleName: true,
        role: true,
        position: true,
        isActive: true,
        allowedActTypes: true,
        allowedDepartments: true,
        canAddEquipment: true,
        canAddEmployee: true,
        canEditActs: true,
        canDeleteActs: true,
        canExportActs: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    res.json({
      ...user,
      allowedActTypes: user.allowedActTypes ? JSON.parse(user.allowedActTypes) : [],
      allowedDepartments: user.allowedDepartments ? JSON.parse(user.allowedDepartments) : [],
    });
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при обновлении пользователя' });
  }
});

// PATCH /api/users/:id/reset-password — reset password
router.patch('/:id/reset-password', validateBody(resetPasswordSchema), async (req: AuthRequest, res) => {
  try {
    const hashedPassword = await bcrypt.hash(req.body.newPassword, 10);
    await prisma.user.update({
      where: { id: req.params.id },
      data: { password: hashedPassword },
    });
    res.json({ message: 'Пароль успешно сброшен' });
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при сбросе пароля' });
  }
});

// PATCH /api/users/:id/toggle-active — activate/deactivate
router.patch('/:id/toggle-active', async (req: AuthRequest, res) => {
  try {
    const target = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!target) {
      return res.status(404).json({ error: 'Пользователь не найден' });
    }

    // Cannot deactivate yourself
    if (target.id === req.userId && target.isActive) {
      return res.status(400).json({ error: 'Нельзя деактивировать самого себя' });
    }

    // Cannot deactivate last ADMIN
    if (target.role === 'ADMIN' && target.isActive) {
      const adminCount = await prisma.user.count({ where: { role: 'ADMIN', isActive: true } });
      if (adminCount <= 1) {
        return res.status(400).json({ error: 'Нельзя деактивировать последнего активного администратора' });
      }
    }

    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: { isActive: !target.isActive },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    res.json(user);
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при изменении статуса' });
  }
});

// DELETE /api/users/:id — delete user
router.delete('/:id', async (req: AuthRequest, res) => {
  try {
    const target = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!target) {
      return res.status(404).json({ error: 'Пользователь не найден' });
    }

    // Cannot delete yourself
    if (target.id === req.userId) {
      return res.status(400).json({ error: 'Нельзя удалить самого себя' });
    }

    // Cannot delete last ADMIN
    if (target.role === 'ADMIN') {
      const adminCount = await prisma.user.count({ where: { role: 'ADMIN' } });
      if (adminCount <= 1) {
        return res.status(400).json({ error: 'Нельзя удалить последнего администратора' });
      }
    }

    await prisma.user.delete({ where: { id: req.params.id } });
    res.json({ message: 'Пользователь удален' });
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при удалении пользователя' });
  }
});

export default router;
