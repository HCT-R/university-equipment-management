import { Router } from 'express';
import { prisma } from '../index';
import { authMiddleware, loadPermissions, requirePermission } from '../middleware/auth.middleware';
import { validateBody, validateParams } from '../middleware/validate.middleware';
import { createEmployeeSchema, updateEmployeeSchema, idParamSchema } from '../schemas/validation.schemas';
import logger from '../utils/logger';

const router = Router();

router.use(authMiddleware);

// Получить всех сотрудников (с фильтрацией и пагинацией)
router.get('/', async (req, res) => {
  try {
    const { status, page, limit, search, department, position, recent } = req.query;
    
    const where: any = {};
    
    // Фильтр по статусу
    if (status === 'active') {
      where.status = 'ACTIVE';
    } else if (status === 'dismissed') {
      where.status = 'DISMISSED';
    }
    // Если status не указан или 'all' — без фильтра
    
    // Поиск
    if (search && typeof search === 'string') {
      const searchLower = search.toLowerCase();
      where.OR = [
        { firstName: { contains: searchLower, mode: 'insensitive' } },
        { lastName: { contains: searchLower, mode: 'insensitive' } },
        { middleName: { contains: searchLower, mode: 'insensitive' } },
        { iin: { contains: searchLower, mode: 'insensitive' } },
        { email: { contains: searchLower, mode: 'insensitive' } },
        { phone: { contains: searchLower, mode: 'insensitive' } },
      ];
    }
    
    // Фильтр по подразделению
    if (department && typeof department === 'string') {
      where.department = department;
    }
    
    // Фильтр по должности
    if (position && typeof position === 'string') {
      where.position = position;
    }
    
    // Фильтр "недавно добавленные"
    let orderBy: any = { lastName: 'asc' };
    if (recent && typeof recent === 'string') {
      orderBy = { createdAt: 'desc' };
      const days = parseInt(recent);
      if (!isNaN(days) && days > 0) {
        const since = new Date();
        since.setDate(since.getDate() - days);
        where.createdAt = { gte: since };
      }
    }
    
    // Пагинация
    const pageNum = Math.max(1, parseInt(page as string) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(limit as string) || 25));
    const skip = (pageNum - 1) * pageSize;
    
    const [employees, total] = await Promise.all([
      prisma.employee.findMany({
        where,
        include: { equipment: true },
        orderBy,
        skip,
        take: pageSize,
      }),
      prisma.employee.count({ where }),
    ]);
    
    // Счётчики для KPI
    const [totalAll, totalActive, totalDismissed, recentCount] = await Promise.all([
      prisma.employee.count(),
      prisma.employee.count({ where: { status: 'ACTIVE' } }),
      prisma.employee.count({ where: { status: 'DISMISSED' } }),
      prisma.employee.count({ 
        where: { createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } }
      }),
    ]);
    
    res.json({
      data: employees,
      pagination: {
        page: pageNum,
        limit: pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
      stats: {
        total: totalAll,
        active: totalActive,
        dismissed: totalDismissed,
        recentlyAdded: recentCount,
      },
    });
  } catch (error: any) {
    logger.error('Get employees error:', { error: error.message });
    res.status(500).json({ error: 'Ошибка при получении сотрудников' });
  }
});

// Получить сотрудника по ID
router.get('/:id', async (req, res) => {
  try {
    const employee = await prisma.employee.findUnique({
      where: { id: req.params.id },
      include: {
        equipment: true,
        actsReceived: true,
      },
    });
    
    if (!employee) {
      return res.status(404).json({ error: 'Сотрудник не найден' });
    }
    
    res.json(employee);
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при получении сотрудника' });
  }
});

// Получить историю оборудования сотрудника
router.get('/:id/history', async (req, res) => {
  try {
    const history = await prisma.equipmentHistory.findMany({
      where: { employeeId: req.params.id },
      include: {
        equipment: true,
        act: {
          include: {
            receiver: true,
          },
        },
      },
      orderBy: { date: 'desc' },
    });
    
    res.json(history);
  } catch (error: any) {
    logger.error('Get employee history error:', {
      employeeId: req.params.id,
      error: error.message
    });
    res.status(500).json({ error: 'Ошибка при получении истории сотрудника' });
  }
});

// Создать сотрудника
router.post(
  '/',
  loadPermissions,
  requirePermission('canAddEmployee', 'No permission to add employees'),
  validateBody(createEmployeeSchema),
  async (req, res) => {
  try {
    const employee = await prisma.employee.create({
      data: req.body,
    });
    res.status(201).json(employee);
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при создании сотрудника' });
  }
  }
);

// Обновить сотрудника
router.put('/:id', validateBody(updateEmployeeSchema), async (req, res) => {
  try {
    const employee = await prisma.employee.update({
      where: { id: req.params.id },
      data: req.body,
    });
    res.json(employee);
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при обновлении сотрудника' });
  }
});

// Уволить сотрудника (архив)
router.post('/:id/dismiss', async (req, res) => {
  try {
    const { reason } = req.body;
    const employee = await prisma.employee.findUnique({ where: { id: req.params.id } });
    if (!employee) return res.status(404).json({ error: 'Сотрудник не найден' });
    if (employee.status === 'DISMISSED') return res.status(400).json({ error: 'Сотрудник уже уволен' });

    // Открепить оборудование
    await prisma.equipment.updateMany({
      where: { assignedToId: req.params.id },
      data: { assignedToId: null, status: 'AVAILABLE' },
    });

    const updated = await prisma.employee.update({
      where: { id: req.params.id },
      data: {
        status: 'DISMISSED',
        dismissedAt: new Date(),
        dismissReason: reason || 'Не указана',
      },
    });

    res.json(updated);
  } catch (error: any) {
    logger.error('Dismiss employee error:', { employeeId: req.params.id, error: error.message });
    res.status(500).json({ error: 'Ошибка при увольнении сотрудника' });
  }
});

// Восстановить сотрудника
router.post('/:id/restore', async (req, res) => {
  try {
    const employee = await prisma.employee.findUnique({ where: { id: req.params.id } });
    if (!employee) return res.status(404).json({ error: 'Сотрудник не найден' });
    if (employee.status === 'ACTIVE') return res.status(400).json({ error: 'Сотрудник уже активен' });

    const updated = await prisma.employee.update({
      where: { id: req.params.id },
      data: {
        status: 'ACTIVE',
        dismissedAt: null,
        dismissReason: null,
      },
    });

    res.json(updated);
  } catch (error: any) {
    logger.error('Restore employee error:', { employeeId: req.params.id, error: error.message });
    res.status(500).json({ error: 'Ошибка при восстановлении сотрудника' });
  }
});

// Удалить сотрудника
router.delete('/:id', async (req, res) => {
  try {
    const employee = await prisma.employee.findUnique({ where: { id: req.params.id } });
    if (!employee) return res.status(404).json({ error: 'Сотрудник не найден' });

    // Открепить всё оборудование от сотрудника перед удалением
    await prisma.equipment.updateMany({
      where: { assignedToId: req.params.id },
      data: { assignedToId: null, status: 'AVAILABLE' },
    });

    // Удалить все акты, связанные с этим сотрудником
    await prisma.act.deleteMany({
      where: { receiverId: req.params.id },
    });

    // Удалить сотрудника
    await prisma.employee.delete({ where: { id: req.params.id } });
    res.json({ message: 'Сотрудник удален' });
  } catch (error: any) {
    logger.error('Delete employee error:', {
      employeeId: req.params.id,
      error: error.message
    });
    res.status(500).json({ error: 'Ошибка при удалении сотрудника' });
  }
});

export default router;
