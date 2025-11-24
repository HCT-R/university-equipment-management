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
    
    // Генерация номера акта, если не указан
    let finalActNumber = actNumber;
    if (!finalActNumber) {
      const lastAct = await prisma.act.findFirst({
        orderBy: { createdAt: 'desc' },
      });
      finalActNumber = lastAct ? `${parseInt(lastAct.actNumber) + 1}` : '1';
    }
    
    const act = await prisma.act.create({
      data: {
        actNumber: finalActNumber,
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
    
    // Обновить статус оборудования и создать историю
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
            actId: act.id,
            action: 'TRANSFER',
            performedById: receiverId,
            date: new Date(actDate),
            notes: `Передано по акту ${finalActNumber}`,
          },
        });
      } else if (actType === 'RETURN') {
        await prisma.equipment.update({
          where: { id: item.equipmentId },
          data: {
            assignedToId: null,
            status: 'AVAILABLE',
          },
        });
        
        await prisma.equipmentHistory.create({
          data: {
            equipmentId: item.equipmentId,
            actId: act.id,
            action: 'RETURN',
            performedById: receiverId,
            date: new Date(actDate),
            notes: `Возвращено по акту ${finalActNumber}`,
          },
        });
      } else if (actType === 'WRITE_OFF') {
        await prisma.equipment.update({
          where: { id: item.equipmentId },
          data: {
            assignedToId: null,
            status: 'RETIRED',
          },
        });
        
        await prisma.equipmentHistory.create({
          data: {
            equipmentId: item.equipmentId,
            actId: act.id,
            action: 'WRITE_OFF',
            performedById: receiverId,
            date: new Date(actDate),
            notes: `Списано по акту ${finalActNumber}`,
          },
        });
      } else if (actType === 'REPAIR') {
        await prisma.equipment.update({
          where: { id: item.equipmentId },
          data: {
            status: 'IN_REPAIR',
          },
        });
        
        await prisma.equipmentHistory.create({
          data: {
            equipmentId: item.equipmentId,
            actId: act.id,
            action: 'REPAIR',
            performedById: receiverId,
            date: new Date(actDate),
            notes: `Отправлено в ремонт по акту ${finalActNumber}`,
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
