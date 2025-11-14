import { Router } from 'express';
import { prisma } from '../index';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();

router.use(authMiddleware);

// Получить все оборудование
router.get('/', async (req, res) => {
  try {
    const { status, type, assignedToId } = req.query;
    
    const where: any = {};
    if (status) where.status = status;
    if (type) where.type = type;
    if (assignedToId) where.assignedToId = assignedToId;

    const equipment = await prisma.equipment.findMany({
      where,
      include: {
        assignedTo: true,
        history: {
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
      },
    });
    res.json(equipment);
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при получении оборудования' });
  }
});

// Получить оборудование по ID
router.get('/:id', async (req, res) => {
  try {
    const equipment = await prisma.equipment.findUnique({
      where: { id: req.params.id },
      include: {
        assignedTo: true,
        history: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    
    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }
    
    res.json(equipment);
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при получении оборудования' });
  }
});

// Создать оборудование
router.post('/', async (req, res) => {
  try {
    const equipment = await prisma.equipment.create({
      data: req.body,
    });
    
    // Добавить запись в историю
    await prisma.equipmentHistory.create({
      data: {
        equipmentId: equipment.id,
        action: 'CREATED',
        description: 'Оборудование добавлено в систему',
        performedBy: 'System',
      },
    });
    
    res.status(201).json(equipment);
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при создании оборудования' });
  }
});

// Обновить оборудование
router.put('/:id', async (req, res) => {
  try {
    const equipment = await prisma.equipment.update({
      where: { id: req.params.id },
      data: req.body,
    });
    
    // Добавить запись в историю
    await prisma.equipmentHistory.create({
      data: {
        equipmentId: equipment.id,
        action: 'UPDATED',
        description: 'Информация об оборудовании обновлена',
        performedBy: 'System',
      },
    });
    
    res.json(equipment);
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при обновлении оборудования' });
  }
});

// Назначить оборудование сотруднику
router.post('/:id/assign', async (req, res) => {
  try {
    const { employeeId } = req.body;
    
    const equipment = await prisma.equipment.update({
      where: { id: req.params.id },
      data: {
        assignedToId: employeeId,
        status: 'IN_USE',
      },
      include: {
        assignedTo: true,
      },
    });
    
    // Добавить запись в историю
    await prisma.equipmentHistory.create({
      data: {
        equipmentId: equipment.id,
        action: 'ASSIGNED',
        description: `Оборудование назначено ${equipment.assignedTo?.firstName} ${equipment.assignedTo?.lastName}`,
        performedBy: 'System',
      },
    });
    
    res.json(equipment);
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при назначении оборудования' });
  }
});

// Освободить оборудование
router.post('/:id/unassign', async (req, res) => {
  try {
    const equipment = await prisma.equipment.update({
      where: { id: req.params.id },
      data: {
        assignedToId: null,
        status: 'AVAILABLE',
      },
    });
    
    // Добавить запись в историю
    await prisma.equipmentHistory.create({
      data: {
        equipmentId: equipment.id,
        action: 'UNASSIGNED',
        description: 'Оборудование освобождено',
        performedBy: 'System',
      },
    });
    
    res.json(equipment);
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при освобождении оборудования' });
  }
});

// Удалить оборудование
router.delete('/:id', async (req, res) => {
  try {
    await prisma.equipment.delete({
      where: { id: req.params.id },
    });
    res.json({ message: 'Оборудование удалено' });
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при удалении оборудования' });
  }
});

export default router;
