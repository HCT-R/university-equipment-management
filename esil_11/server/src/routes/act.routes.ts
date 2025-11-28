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
    } else {
      // Проверка уникальности пользовательского номера
      const existingAct = await prisma.act.findFirst({
        where: { actNumber: finalActNumber },
      });
      if (existingAct) {
        return res.status(400).json({ error: `Акт с номером "${finalActNumber}" уже существует` });
      }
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

// Получить HTML предварительный просмотр акта
router.get('/:id/preview', async (req, res) => {
  try {
    // Проверка токена из query параметра для открытия в новой вкладке
    const tokenFromQuery = req.query.token as string;
    if (tokenFromQuery) {
      req.headers.authorization = `Bearer ${tokenFromQuery}`;
    }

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

    const actTypeLabels: Record<string, string> = {
      TRANSFER: 'Акт передачи оборудования',
      RETURN: 'Акт возврата оборудования',
      WRITE_OFF: 'Акт списания оборудования',
      REPAIR: 'Акт отправки в ремонт',
    };

    const html = `
<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${actTypeLabels[act.actType]} №${act.actNumber}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Times New Roman', Times, serif; font-size: 12pt; line-height: 1.6; padding: 2cm; }
    .header { text-align: center; margin-bottom: 30px; }
    .header h1 { font-size: 16pt; font-weight: bold; margin-bottom: 10px; }
    .info { margin-bottom: 30px; }
    .info-row { margin-bottom: 10px; }
    .info-label { font-weight: bold; display: inline-block; min-width: 150px; }
    table { width: 100%; border-collapse: collapse; margin: 20px 0; }
    th, td { border: 1px solid #000; padding: 8px; text-align: left; }
    th { background-color: #f0f0f0; font-weight: bold; }
    .signatures { margin-top: 50px; display: flex; justify-content: space-between; }
    .signature { width: 45%; }
    .signature-line { border-bottom: 1px solid #000; margin: 10px 0; padding-bottom: 5px; min-height: 30px; }
    @media print {
      body { padding: 1cm; }
      .no-print { display: none; }
    }
    .print-button { 
      position: fixed; 
      top: 20px; 
      right: 20px; 
      padding: 10px 20px; 
      background: #007bff; 
      color: white; 
      border: none; 
      border-radius: 5px; 
      cursor: pointer; 
      font-size: 14px;
    }
    .print-button:hover { background: #0056b3; }
  </style>
</head>
<body>
  <button class="print-button no-print" onclick="window.print()">Печать</button>
  
  <div class="header">
    <h1>${actTypeLabels[act.actType]}</h1>
    <p>№ ${act.actNumber} от ${new Date(act.actDate).toLocaleDateString('ru-RU')}</p>
  </div>

  <div class="info">
    <div class="info-row">
      <span class="info-label">Получатель:</span>
      <span>${act.receiver.lastName} ${act.receiver.firstName} ${act.receiver.middleName || ''}</span>
    </div>
    <div class="info-row">
      <span class="info-label">Отдел:</span>
      <span>${act.receiver.department}</span>
    </div>
    <div class="info-row">
      <span class="info-label">Должность:</span>
      <span>${act.receiver.position}</span>
    </div>
    ${act.notes ? `
    <div class="info-row">
      <span class="info-label">Примечания:</span>
      <span>${act.notes}</span>
    </div>
    ` : ''}
  </div>

  <table>
    <thead>
      <tr>
        <th>№</th>
        <th>Наименование</th>
        <th>Инвентарный номер</th>
        <th>Модель</th>
        <th>Количество</th>
      </tr>
    </thead>
    <tbody>
      ${act.equipment.map((item, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${item.equipment.name}</td>
        <td>${item.equipment.inventoryNumber}</td>
        <td>${item.equipment.model || '—'}</td>
        <td>${item.quantity}</td>
      </tr>
      `).join('')}
    </tbody>
  </table>

  <div class="signatures">
    <div class="signature">
      <p>Передал:</p>
      <div class="signature-line"></div>
      <p style="font-size: 10pt; color: #666;">(подпись)</p>
    </div>
    <div class="signature">
      <p>Принял:</p>
      <div class="signature-line">${act.receiver.lastName} ${act.receiver.firstName[0]}.${act.receiver.middleName ? act.receiver.middleName[0] + '.' : ''}</div>
      <p style="font-size: 10pt; color: #666;">(подпись)</p>
    </div>
  </div>
</body>
</html>
    `;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  } catch (error) {
    console.error('Error generating preview:', error);
    res.status(500).json({ error: 'Ошибка при генерации предварительного просмотра' });
  }
});

export default router;
