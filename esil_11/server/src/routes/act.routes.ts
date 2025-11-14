import { Router } from 'express';
import { prisma } from '../index';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();

router.use(authMiddleware);

// Получить все акты
router.get('/', async (req, res) => {
  try {
    const acts = await prisma.act.findMany({
      include: {
        receiver: true,
        equipment: {
          include: {
            equipment: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json(acts);
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при получении актов' });
  }
});

// Получить акт по ID
router.get('/:id', async (req, res) => {
  try {
    const act = await prisma.act.findUnique({
      where: { id: req.params.id },
      include: {
        receiver: true,
        equipment: {
          include: {
            equipment: true,
          },
        },
      },
    });
    
    if (!act) {
      return res.status(404).json({ error: 'Акт не найден' });
    }
    
    res.json(act);
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при получении акта' });
  }
});

// Создать акт
router.post('/', async (req, res) => {
  try {
    const { actNumber, actType, actDate, receiverId, notes, equipment } = req.body;
    
    const act = await prisma.act.create({
      data: {
        actNumber,
        actType,
        actDate: new Date(actDate),
        receiverId,
        notes,
        equipment: {
          create: equipment.map((item: any) => ({
            equipmentId: item.equipmentId,
            quantity: item.quantity || 1,
            notes: item.notes,
          })),
        },
      },
      include: {
        receiver: true,
        equipment: {
          include: {
            equipment: true,
          },
        },
      },
    });
    
    // Обновить статус оборудования
    for (const item of equipment) {
      if (actType === 'TRANSFER') {
        await prisma.equipment.update({
          where: { id: item.equipmentId },
          data: {
            assignedToId: receiverId,
            status: 'IN_USE',
          },
        });
        
        await prisma.equipmentHistory.create({
          data: {
            equipmentId: item.equipmentId,
            action: 'TRANSFERRED',
            description: `Передано по акту ${actNumber}`,
            performedBy: 'System',
          },
        });
      }
    }
    
    res.status(201).json(act);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Ошибка при создании акта' });
  }
});

// Обновить акт
router.put('/:id', async (req, res) => {
  try {
    const act = await prisma.act.update({
      where: { id: req.params.id },
      data: req.body,
      include: {
        receiver: true,
        equipment: {
          include: {
            equipment: true,
          },
        },
      },
    });
    res.json(act);
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при обновлении акта' });
  }
});

// Удалить акт
router.delete('/:id', async (req, res) => {
  try {
    await prisma.act.delete({
      where: { id: req.params.id },
    });
    res.json({ message: 'Акт удален' });
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при удалении акта' });
  }
});

export default router;
