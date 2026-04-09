import { Router, Request, Response } from 'express';
import multer from 'multer';
import ExcelJS from 'exceljs';
import Docxtemplater from 'docxtemplater';
import PizZip from 'pizzip';
import fs from 'fs';
import path from 'path';
import { prisma } from '../index';
import { authMiddleware, adminMiddleware, adminOnlyMiddleware } from '../middleware/auth.middleware';
import logger from '../utils/logger';
import { PATHS } from '../utils/paths';

const router = Router();
const upload = multer({ dest: 'uploads/' });

router.use(authMiddleware);

// Импорт оборудования из Excel (ADMIN only)
router.post('/equipment/import', adminOnlyMiddleware, upload.single('file'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Файл не предоставлен' });
    }

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(req.file.path);
    const ws = wb.worksheets[0];
    const hdrs: string[] = [];
    const data: any[] = [];
    ws.eachRow((row, rowNumber) => {
      if (rowNumber === 1) {
        row.eachCell((cell, colNumber) => { hdrs[colNumber] = String(cell.value ?? ''); });
      } else {
        const rowData: any = {};
        row.eachCell((cell, colNumber) => { rowData[hdrs[colNumber]] = cell.value; });
        data.push(rowData);
      }
    });

    const imported = [];
    
    for (const row of data) {
      try {
        const equipment = await prisma.equipment.create({
          data: {
            inventoryNumber: row['Инвентарный номер'] || row['inventoryNumber'],
            name: row['Название'] || row['name'],
            type: row['Тип'] || row['type'] || 'OTHER',
            model: row['Модель'] || row['model'],
            serialNumber: row['Серийный номер'] || row['serialNumber'],
            manufacturer: row['Производитель'] || row['manufacturer'],
            purchaseDate: row['Дата покупки'] ? new Date(row['Дата покупки']) : undefined,
            price: row['Цена'] || row['price'],
            status: row['Статус'] || row['status'] || 'AVAILABLE',
            description: row['Описание'] || row['description'],
          },
        });
        imported.push(equipment);
      } catch (error) {
        const err = error as Error;
        logger.error('Equipment import row error:', {
          error: err.message,
          rowData: row,
          stack: err.stack
        });
      }
    }

    // Удалить загруженный файл
    fs.unlinkSync(req.file.path);

    res.json({ message: `Импортировано ${imported.length} записей`, data: imported });
  } catch (error) {
    const err = error as Error;
    logger.error('Equipment import error:', {
      error: err.message,
      stack: err.stack,
      url: req.url
    });
    res.status(500).json({ error: 'Ошибка при импорте' });
  }
});

// Экспорт оборудования в Excel (ADMIN + MANAGER)
router.get('/equipment/export', adminMiddleware, async (req: Request, res: Response) => {
  try {
    const equipment = await prisma.equipment.findMany({
      include: {
        assignedTo: true,
      },
    });

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Оборудование');

    // Заголовки
    worksheet.columns = [
      { header: 'Инвентарный номер', key: 'inventoryNumber', width: 20 },
      { header: 'Название', key: 'name', width: 30 },
      { header: 'Тип', key: 'type', width: 15 },
      { header: 'Модель', key: 'model', width: 20 },
      { header: 'Серийный номер', key: 'serialNumber', width: 20 },
      { header: 'Производитель', key: 'manufacturer', width: 20 },
      { header: 'Дата покупки', key: 'purchaseDate', width: 15 },
      { header: 'Цена', key: 'price', width: 12 },
      { header: 'Статус', key: 'status', width: 15 },
      { header: 'Закреплен за', key: 'assignedTo', width: 30 },
      { header: 'Описание', key: 'description', width: 40 },
    ];

    // Стилизация заголовков
    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE0E0E0' },
    };

    // Данные
    equipment.forEach((item) => {
      worksheet.addRow({
        inventoryNumber: item.inventoryNumber,
        name: item.name,
        type: item.type,
        model: item.model,
        serialNumber: item.serialNumber,
        manufacturer: item.manufacturer,
        purchaseDate: item.purchaseDate ? new Date(item.purchaseDate).toLocaleDateString('ru-RU') : '',
        price: item.price,
        status: item.status,
        assignedTo: item.assignedTo ? `${item.assignedTo.firstName} ${item.assignedTo.lastName}` : '',
        description: item.description,
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=equipment.xlsx');

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    const err = error as Error;
    logger.error('Employees export error:', {
      error: err.message,
      stack: err.stack,
      url: req.url
    });
    res.status(500).json({ error: 'Ошибка при экспорте' });
  }
});

// Экспорт акта в Word (ADMIN + MANAGER)
router.get('/act/:id/export', adminMiddleware, async (req: Request, res: Response) => {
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

    // Шаблон Word
    const templatePath = PATHS.actTemplate;
    
    // Проверяем существование шаблона, если нет - создаем простой документ
    if (!fs.existsSync(templatePath)) {
      return res.status(500).json({ error: 'Шаблон акта не найден' });
    }

    const content = fs.readFileSync(templatePath, 'binary');
    const zip = new PizZip(content);
    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
    });

    // Функция для получения месяца прописью
    const getMonthName = (date: Date) => {
      const months = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
                      'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
      return months[date.getMonth()];
    };

    const actDate = new Date(act.actDate);
    const currentDate = new Date();

    // Данные для шаблона в формате как в вашем акте
    doc.render({
      actNumber: act.actNumber,
      actDay: actDate.getDate(),
      actMonth: getMonthName(actDate),
      actYear: actDate.getFullYear(),
      actType: act.actType === 'TRANSFER' ? 'передачи' : act.actType === 'RETURN' ? 'возврата' : 'списания',
      fromDepartment: 'кафедра СГД', // TODO: сделать динамическим
      toDepartment: act.receiver.department,
      receiverName: `${act.receiver.lastName} ${act.receiver.firstName} ${act.receiver.middleName || ''}`.trim(),
      receiverPosition: act.receiver.position,
      receiverDepartment: act.receiver.department,
      transmitterName: 'Салтанат Абраевна', // TODO: получать из системы
      transmitterPosition: 'Заведующий складом', // TODO: получать из системы
      equipment: act.equipment.map((item, index) => ({
        num: index + 1,
        name: item.equipment.name,
        invNum: item.equipment.inventoryNumber,
        serial: item.equipment.serialNumber || '-',
        qty: item.quantity,
        year: item.equipment.purchaseDate ? new Date(item.equipment.purchaseDate).getFullYear() : '-',
        condition: item.equipment.status === 'IN_USE' ? 'Рабочий' : 'Требует ремонта',
        model: item.equipment.model,
        notes: item.notes,
      })),
      notes: act.notes,
      currentDay: currentDate.getDate(),
      currentMonth: getMonthName(currentDate),
      currentYear: currentDate.getFullYear(),
    });

    const buf = doc.getZip().generate({ type: 'nodebuffer' });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename=act-${act.actNumber}.docx`);
    res.send(buf);
  } catch (error) {
    const err = error as Error;
    logger.error('Act generation error:', {
      error: err.message,
      stack: err.stack,
      url: req.url,
      actData: req.body
    });
    res.status(500).json({ error: 'Ошибка при экспорте акта' });
  }
});

// Импорт сотрудников из Excel (ADMIN only)
router.post('/employees/import', adminOnlyMiddleware, upload.single('file'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Файл не предоставлен' });
    }

    const wb2 = new ExcelJS.Workbook();
    await wb2.xlsx.readFile(req.file.path);
    const ws2 = wb2.worksheets[0];
    const hdrs2: string[] = [];
    const data: any[] = [];
    ws2.eachRow((row, rowNumber) => {
      if (rowNumber === 1) {
        row.eachCell((cell, colNumber) => { hdrs2[colNumber] = String(cell.value ?? ''); });
      } else {
        const rowData: any = {};
        row.eachCell((cell, colNumber) => { rowData[hdrs2[colNumber]] = cell.value; });
        data.push(rowData);
      }
    });

    const imported = [];
    
    for (const row of data) {
      try {
        const employee = await prisma.employee.create({
          data: {
            firstName: row['Имя'] || row['firstName'],
            lastName: row['Фамилия'] || row['lastName'],
            middleName: row['Отчество'] || row['middleName'],
            position: row['Должность'] || row['position'],
            department: row['Подразделение'] || row['department'],
            phone: row['Телефон'] || row['phone'],
            email: row['Email'] || row['email'],
          },
        });
        imported.push(employee);
      } catch (error) {
        const err = error as Error;
        logger.error('Employee import row error:', {
          error: err.message,
          rowData: row,
          stack: err.stack
        });
      }
    }

    fs.unlinkSync(req.file.path);

    res.json({ message: `Импортировано ${imported.length} сотрудников`, data: imported });
  } catch (error) {
    const err = error as Error;
    logger.error('Employees import error:', {
      error: err.message,
      stack: err.stack,
      url: req.url
    });
    res.status(500).json({ error: 'Ошибка при импорте сотрудников' });
  }
});

// Экспорт сотрудников в Excel (ADMIN + MANAGER)
router.get('/employees/export', adminMiddleware, async (req: Request, res: Response) => {
  try {
    const employees = await prisma.employee.findMany({
      include: {
        equipment: true,
      },
    });

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Сотрудники');

    worksheet.columns = [
      { header: 'Фамилия', key: 'lastName', width: 20 },
      { header: 'Имя', key: 'firstName', width: 20 },
      { header: 'Отчество', key: 'middleName', width: 20 },
      { header: 'Должность', key: 'position', width: 25 },
      { header: 'Подразделение', key: 'department', width: 30 },
      { header: 'Телефон', key: 'phone', width: 15 },
      { header: 'Email', key: 'email', width: 25 },
      { header: 'Количество техники', key: 'equipmentCount', width: 20 },
    ];

    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE0E0E0' },
    };

    employees.forEach((employee) => {
      worksheet.addRow({
        lastName: employee.lastName,
        firstName: employee.firstName,
        middleName: employee.middleName,
        position: employee.position,
        department: employee.department,
        phone: employee.phone,
        email: employee.email,
        equipmentCount: employee.equipment.length,
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=employees.xlsx');

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    const err = error as Error;
    logger.error('Employees export error:', {
      error: err.message,
      stack: err.stack,
      url: req.url
    });
    res.status(500).json({ error: 'Ошибка при экспорте сотрудников' });
  }
});

export default router;
