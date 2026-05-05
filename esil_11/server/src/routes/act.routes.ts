import { Router } from 'express';
import { prisma } from '../index';
import { authMiddleware, adminMiddleware, loadPermissions, AuthRequest } from '../middleware/auth.middleware';
import logger from '../utils/logger';

const router = Router();

function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[char];
  });
}

function pdfValue(value: unknown, fallback = '—'): string {
  const text = String(value ?? '').trim();
  return escapeHtml(text || fallback);
}

function receiverFullName(receiver: any): string {
  return pdfValue([receiver.lastName, receiver.firstName, receiver.middleName].filter(Boolean).join(' '), '');
}

function receiverInitials(receiver: any): string {
  const firstInitial = receiver.firstName?.[0] ? `${receiver.firstName[0]}.` : '';
  const middleInitial = receiver.middleName?.[0] ? `${receiver.middleName[0]}.` : '';
  return pdfValue(`${receiver.lastName || ''} ${firstInitial}${middleInitial}`.trim(), '');
}

function safePdfFilename(value: unknown): string {
  return String(value ?? 'act').replace(/[^a-zA-Z0-9._-]/g, '_') || 'act';
}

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

// Создать акт — ADMIN or MANAGER with permissions
router.post('/', adminMiddleware, loadPermissions, async (req: AuthRequest, res) => {
  try {
    const { actNumber, actType, actDate, receiverId, transferBy, transferFrom, notes, equipment } = req.body;
    const perms = req.userPermissions!;

    // Check act type permission for MANAGER
    if (req.userRole !== 'ADMIN') {
      if (!perms.allowedActTypes.includes(actType)) {
        return res.status(403).json({ error: `У вас нет права создавать акты типа "${actType}"` });
      }

      // Check department permission
      if (perms.allowedDepartments.length > 0) {
        const receiver = await prisma.employee.findUnique({ where: { id: receiverId } });
        if (receiver && !perms.allowedDepartments.includes(receiver.department)) {
          return res.status(403).json({ error: `У вас нет права создавать акты для подразделения "${receiver.department}"` });
        }
      }
    }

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
        transferBy,
        transferFrom,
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
            employeeId: receiverId,
            action: 'TRANSFER',
            fromLocation: transferFrom || 'Склад',
            toLocation: act.receiver.department,
            performedById: receiverId,
            date: new Date(actDate),
            notes: `Передано ${act.receiver.lastName} ${act.receiver.firstName} по акту №${finalActNumber}`,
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
            employeeId: receiverId,
            action: 'RETURN',
            fromLocation: act.receiver.department,
            toLocation: 'Склад',
            performedById: receiverId,
            date: new Date(actDate),
            notes: `Возвращено от ${act.receiver.lastName} ${act.receiver.firstName} по акту №${finalActNumber}`,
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
            employeeId: receiverId,
            action: 'WRITE_OFF',
            fromLocation: act.receiver.department,
            toLocation: 'Списано',
            performedById: receiverId,
            date: new Date(actDate),
            notes: `Списано по акту №${finalActNumber}`,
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
            employeeId: receiverId,
            action: 'REPAIR',
            fromLocation: act.receiver.department || 'Текущее местоположение',
            toLocation: 'Ремонт',
            performedById: receiverId,
            date: new Date(actDate),
            notes: `Отправлено в ремонт по акту №${finalActNumber}`,
          },
        });
      }
    }

    res.status(201).json(act);
  } catch (error) {
    const err = error as Error;
    logger.error('Error creating act:', {
      error: err.message,
      stack: err.stack,
      url: req.url,
      actData: { type: req.body.type, date: req.body.date }
    });
    res.status(500).json({ error: 'Ошибка при создании акта' });
  }
});

// Обновить акт — ADMIN or MANAGER with canEditActs
router.put('/:id', adminMiddleware, loadPermissions, async (req: AuthRequest, res) => {
  try {
    const perms = req.userPermissions!;
    if (req.userRole !== 'ADMIN' && !perms.canEditActs) {
      return res.status(403).json({ error: 'У вас нет права редактировать акты' });
    }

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

// Удалить акт — ADMIN or MANAGER with canDeleteActs
router.delete('/:id', adminMiddleware, loadPermissions, async (req: AuthRequest, res) => {
  try {
    const perms = req.userPermissions!;
    if (req.userRole !== 'ADMIN' && !perms.canDeleteActs) {
      return res.status(403).json({ error: 'У вас нет права удалять акты' });
    }

    await prisma.act.delete({
      where: { id: req.params.id },
    });
    res.json({ message: 'Акт удален' });
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при удалении акта' });
  }
});

// Экспорт акта в PDF — ADMIN or MANAGER with canExportActs
router.get('/:id/pdf', adminMiddleware, loadPermissions, async (req: AuthRequest, res) => {
  try {
    const perms = req.userPermissions!;
    if (req.userRole !== 'ADMIN' && !perms.canExportActs) {
      return res.status(403).json({ error: 'У вас нет права экспортировать акты' });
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

    const puppeteer = require('puppeteer');
    const browser = await puppeteer.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu'
      ]
    });
    const page = await browser.newPage();

    const getActTitle = (actType: string, transferFrom?: string) => {
      switch (actType) {
        case 'TRANSFER':
          return 'Акт передачи оборудования';
        case 'RETURN':
          return `Акт передачи основных средств из "${transferFrom || 'отдела'}" в отдел ЦИТ`;
        case 'WRITE_OFF':
          return 'Акт списания оборудования';
        case 'REPAIR':
          return 'Акт отправки в ремонт';
        default:
          return 'Акт';
      }
    };

    const actTitle = escapeHtml(getActTitle(act.actType, (act as any).transferFrom));
    const receiverName = receiverFullName(act.receiver);
    const receiverSignature = receiverInitials(act.receiver);
    const pdfFilename = safePdfFilename(act.actNumber);

    const html = `
<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <style>
    body {
      font-family: 'Times New Roman', serif;
      font-size: 12pt;
      line-height: 1.4;
      margin: 0;
      padding: 20px;
    }
    .header {
      text-align: center;
      margin-bottom: 30px;
    }
    .header h1 {
      font-size: 16pt;
      font-weight: bold;
      margin-bottom: 10px;
    }
    .info {
      margin-bottom: 30px;
    }
    .info-row {
      margin-bottom: 8px;
    }
    .info-label {
      font-weight: bold;
      display: inline-block;
      min-width: 120px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 20px 0;
    }
    th, td {
      border: 1px solid #000;
      padding: 6px;
      text-align: left;
      font-size: 10pt;
    }
    th {
      background-color: #f0f0f0;
      font-weight: bold;
      text-align: center;
    }
    .signatures {
      margin-top: 40px;
      display: flex;
      justify-content: space-between;
    }
    .signature {
      width: 45%;
    }
    .signature-line {
      border-bottom: 1px solid #000;
      margin: 10px 0;
      height: 30px;
    }
    .signature-text {
      font-size: 10pt;
      color: #666;
      margin-top: 5px;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>${actTitle}</h1>
    <p>№ ${pdfValue(act.actNumber)} от ${new Date(act.actDate).toLocaleDateString('ru-RU')}</p>
  </div>

  <div class="info">
    <div class="info-row">
      <span class="info-label">Получатель:</span>
      <span>${receiverName}</span>
    </div>
    <div class="info-row">
      <span class="info-label">Телефон:</span>
      <span>${pdfValue(act.receiver.phone)}</span>
    </div>
    <div class="info-row">
      <span class="info-label">Отдел:</span>
      <span>${pdfValue(act.receiver.department)}</span>
    </div>
    <div class="info-row">
      <span class="info-label">Должность:</span>
      <span>${pdfValue(act.receiver.position)}</span>
    </div>
    ${(act as any).transferFrom ? `
    <div class="info-row">
      <span class="info-label">Передается из:</span>
      <span>${pdfValue((act as any).transferFrom)}</span>
    </div>
    ` : ''}
    ${act.transferBy ? `
    <div class="info-row">
      <span class="info-label">Передал через:</span>
      <span>${pdfValue(act.transferBy)}</span>
    </div>
    ` : ''}
    ${act.notes ? `
    <div class="info-row">
      <span class="info-label">Примечания:</span>
      <span>${pdfValue(act.notes)}</span>
    </div>
    ` : ''}
  </div>

  <table>
    <thead>
      <tr>
        <th width="5%">№</th>
        <th width="25%">Наименование</th>
        <th width="15%">Категория</th>
        <th width="15%">Инв. номер</th>
        <th width="15%">Модель</th>
        <th width="15%">Серийный номер</th>
        <th width="10%">Кол-во</th>
      </tr>
    </thead>
    <tbody>
      ${act.equipment.map((item, index) => `
      <tr>
        <td style="text-align: center;">${index + 1}</td>
        <td>${pdfValue(item.equipment.name, '')}</td>
        <td>${pdfValue(item.equipment.category)}</td>
        <td>${pdfValue(item.equipment.inventoryNumber, '')}</td>
        <td>${pdfValue(item.equipment.model)}</td>
        <td>${pdfValue(item.equipment.serialNumber)}</td>
        <td style="text-align: center;">${pdfValue(item.quantity)}</td>
      </tr>
      `).join('')}
    </tbody>
  </table>

  <div class="signatures">
    <div class="signature">
      <p><strong>Передал:</strong></p>
      <div class="signature-line">${act.actType === 'RETURN' ? receiverSignature : ''}</div>
      <div class="signature-text">(подпись)</div>
    </div>
    <div class="signature">
      <p><strong>Принял:</strong></p>
      <div class="signature-line">${act.actType !== 'RETURN' ? receiverSignature : ''}</div>
      <div class="signature-text">(подпись)</div>
    </div>
  </div>

  <div style="text-align: center; margin-top: 50px;">
    <p><strong>Директор ЦИТ:</strong> _________________ Жаканов М.А.</p>
    <div class="signature-text" style="margin-top: 10px;">(подпись)</div>
  </div>
</body>
</html>
    `;

    await page.setContent(html, { waitUntil: 'networkidle0' });

    const pdf = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '20px', right: '20px', bottom: '20px', left: '20px' }
    });

    await browser.close();

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="act-${pdfFilename}.pdf"`);
    res.send(Buffer.from(pdf));

  } catch (error) {
    const err = error as Error;
    logger.error('Error generating PDF:', {
      error: err.message,
      stack: err.stack,
      url: req.url,
      actId: req.params.id
    });
    res.status(500).json({ error: 'Ошибка при генерации PDF' });
  }
});

export default router;
