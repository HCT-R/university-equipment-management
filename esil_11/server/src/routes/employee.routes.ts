import { Router } from 'express';
import { prisma } from '../index';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();

router.use(authMiddleware);

// Получить всех сотрудников
router.get('/', async (req, res) => {
  try {
    const employees = await prisma.employee.findMany({
      include: {
        equipment: true,
      },
    });
    res.json(employees);
  } catch (error) {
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

// Создать сотрудника
router.post('/', async (req, res) => {
  try {
    const employee = await prisma.employee.create({
      data: req.body,
    });
    res.status(201).json(employee);
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при создании сотрудника' });
  }
});

// Обновить сотрудника
router.put('/:id', async (req, res) => {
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
    console.error('Delete employee error:', error);
    res.status(500).json({ error: 'Ошибка при удалении сотрудника' });
  }
});

export default router;
