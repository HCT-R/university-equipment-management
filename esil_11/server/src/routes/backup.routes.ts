import express from 'express';
import { PrismaClient } from '@prisma/client';
import ExcelJS from 'exceljs';
import { authMiddleware } from '../middleware/auth.middleware';
import { log } from '../utils/logger';

const router = express.Router();
const prisma = new PrismaClient();

// Проверка прав администратора
const adminOnly = (req: any, res: any, next: any) => {
  if (req.userRole !== 'ADMIN') {
    return res.status(403).json({ error: 'Доступ разрешен только администраторам' });
  }
  next();
};

// Экспорт только сотрудников в JSON
router.get('/export/employees', authMiddleware, adminOnly, async (req, res) => {
  try {
    log.info('Экспорт сотрудников в JSON');

    const employees = await prisma.employee.findMany({
      include: {
        equipment: {
          select: {
            id: true,
            inventoryNumber: true,
            name: true,
            type: true
          }
        },
        _count: {
          select: { equipment: true }
        }
      }
    });

    const backupData = {
      metadata: {
        exportDate: new Date().toISOString(),
        type: 'employees',
        totalEmployees: employees.length
      },
      employees: employees.map(emp => ({
        id: emp.id,
        firstName: emp.firstName,
        lastName: emp.lastName,
        middleName: emp.middleName,
        position: emp.position,
        department: emp.department,
        phone: emp.phone,
        email: emp.email,
        iin: emp.iin,
        equipmentCount: emp._count.equipment,
        equipment: emp.equipment.map(eq => ({
          inventoryNumber: eq.inventoryNumber,
          name: eq.name,
          type: eq.type
        })),
        createdAt: emp.createdAt
      }))
    };

    const fileName = `employees_backup_${new Date().toISOString().split('T')[0]}.json`;
    
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    
    log.info(`Экспорт сотрудников завершен: ${fileName}`);
    res.json(backupData);

  } catch (error: any) {
    log.error('Ошибка экспорта сотрудников:', error.message);
    res.status(500).json({ error: 'Ошибка при экспорте сотрудников' });
  }
});

// Экспорт только оборудования в JSON
router.get('/export/equipment', authMiddleware, adminOnly, async (req, res) => {
  try {
    log.info('Экспорт оборудования в JSON');

    const equipment = await prisma.equipment.findMany({
      include: {
        assignedTo: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            department: true
          }
        },
        images: true
      }
    });

    const totalValue = equipment.reduce((sum, eq) => sum + (eq.price || 0), 0);

    const backupData = {
      metadata: {
        exportDate: new Date().toISOString(),
        type: 'equipment',
        totalEquipment: equipment.length,
        totalValue: totalValue
      },
      equipment: equipment.map(eq => ({
        id: eq.id,
        inventoryNumber: eq.inventoryNumber,
        name: eq.name,
        category: eq.category,
        type: eq.type,
        model: eq.model,
        serialNumber: eq.serialNumber,
        manufacturer: eq.manufacturer,
        purchaseDate: eq.purchaseDate,
        price: eq.price,
        warrantyExpiry: eq.warrantyExpiry,
        status: eq.status,
        description: eq.description,
        assignedTo: eq.assignedTo ? {
          id: eq.assignedTo.id,
          firstName: eq.assignedTo.firstName,
          lastName: eq.assignedTo.lastName,
          department: eq.assignedTo.department
        } : null,
        imagesCount: eq.images.length,
        createdAt: eq.createdAt
      }))
    };

    const fileName = `equipment_backup_${new Date().toISOString().split('T')[0]}.json`;
    
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    
    log.info(`Экспорт оборудования завершен: ${fileName}`);
    res.json(backupData);

  } catch (error: any) {
    log.error('Ошибка экспорта оборудования:', error.message);
    res.status(500).json({ error: 'Ошибка при экспорте оборудования' });
  }
});

// Экспорт всех данных в JSON
router.get('/export/json', authMiddleware, adminOnly, async (req, res) => {
  try {
    log.info('Экспорт данных в JSON');

    // Получаем все данные из базы
    const employees = await prisma.employee.findMany({
      include: {
        equipment: {
          include: {
            assignedTo: true
          }
        },
        _count: {
          select: { equipment: true }
        }
      }
    });

    const equipment = await prisma.equipment.findMany({
      include: {
        assignedTo: true
      }
    });

    const acts = await prisma.act.findMany({
      include: {
        receiver: true,
        equipment: {
          include: {
            equipment: true
          }
        }
      }
    });

    const equipmentHistory = await prisma.equipmentHistory.findMany({
      include: {
        equipment: true,
        employee: true
      },
      orderBy: {
        date: 'desc'
      }
    });

    const backupData = {
      metadata: {
        exportDate: new Date().toISOString(),
        version: '1.0',
        totalEmployees: employees.length,
        totalEquipment: equipment.length,
        totalActs: acts.length,
        totalHistoryRecords: equipmentHistory.length
      },
      employees: employees.map(emp => ({
        id: emp.id,
        firstName: emp.firstName,
        lastName: emp.lastName,
        middleName: emp.middleName,
        position: emp.position,
        department: emp.department,
        phone: emp.phone,
        email: emp.email,
        iin: emp.iin,
        createdAt: emp.createdAt,
        updatedAt: emp.updatedAt,
        equipmentCount: emp._count.equipment,
        assignedEquipment: emp.equipment.map(eq => ({
          inventoryNumber: eq.inventoryNumber,
          name: eq.name,
          status: eq.status
        }))
      })),
      equipment: equipment.map(eq => ({
        id: eq.id,
        inventoryNumber: eq.inventoryNumber,
        name: eq.name,
        category: eq.category,
        type: eq.type,
        model: eq.model,
        serialNumber: eq.serialNumber,
        manufacturer: eq.manufacturer,
        purchaseDate: eq.purchaseDate,
        price: eq.price,
        status: eq.status,
        description: eq.description,
        assignedTo: eq.assignedTo ? {
          firstName: eq.assignedTo.firstName,
          lastName: eq.assignedTo.lastName,
          department: eq.assignedTo.department
        } : null,
        createdAt: eq.createdAt,
        updatedAt: eq.updatedAt
      })),
      acts: acts.map(act => ({
        id: act.id,
        actNumber: act.actNumber,
        actType: act.actType,
        actDate: act.actDate,
        receiver: act.receiver ? {
          firstName: act.receiver.firstName,
          lastName: act.receiver.lastName,
          department: act.receiver.department
        } : null,
        transferFrom: act.transferFrom,
        transferBy: act.transferBy,
        notes: act.notes,
        equipment: act.equipment.map(actEq => ({
          inventoryNumber: actEq.equipment.inventoryNumber,
          name: actEq.equipment.name,
          quantity: actEq.quantity,
          notes: actEq.notes
        })),
        createdAt: act.createdAt
      })),
      history: equipmentHistory.map(hist => ({
        id: hist.id,
        date: hist.date,
        action: hist.action,
        equipment: {
          inventoryNumber: hist.equipment.inventoryNumber,
          name: hist.equipment.name
        },
        employee: hist.employee ? {
          firstName: hist.employee.firstName,
          lastName: hist.employee.lastName
        } : null,
        fromLocation: hist.fromLocation,
        toLocation: hist.toLocation,
        notes: hist.notes
      }))
    };

    const fileName = `backup_${new Date().toISOString().split('T')[0]}.json`;
    
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    
    log.info(`JSON экспорт завершен: ${fileName}`);
    res.json(backupData);

  } catch (error: any) {
    log.error('Ошибка экспорта JSON:', error.message);
    res.status(500).json({ error: 'Ошибка при экспорте данных' });
  }
});

// Экспорт в Excel
router.get('/export/excel', authMiddleware, adminOnly, async (req, res) => {
  try {
    log.info('Экспорт данных в Excel');

    // Получаем данные
    const employees = await prisma.employee.findMany({
      include: {
        equipment: true,
        _count: { select: { equipment: true } }
      }
    });

    const equipment = await prisma.equipment.findMany({
      include: {
        assignedTo: true
      }
    });

    const acts = await prisma.act.findMany({
      include: {
        receiver: true,
        equipment: { include: { equipment: true } }
      }
    });

    // Создаем Excel файл
    const workbook = new ExcelJS.Workbook();

    // Лист "Сотрудники"
    const employeesData = employees.map(emp => ({
      'ID': emp.id,
      'Фамилия': emp.lastName,
      'Имя': emp.firstName,
      'Отчество': emp.middleName || '',
      'Должность': emp.position,
      'Отдел': emp.department,
      'Телефон': emp.phone || '',
      'Email': emp.email || '',
      'ИИН': emp.iin || '',
      'Количество оборудования': emp._count.equipment,
      'Дата создания': emp.createdAt.toLocaleDateString('ru-RU'),
      'Дата обновления': emp.updatedAt.toLocaleDateString('ru-RU')
    }));
    
    const employeesSheet = workbook.addWorksheet('Сотрудники');
    if (employeesData.length > 0) {
      employeesSheet.columns = Object.keys(employeesData[0]).map(key => ({ header: key, key, width: 22 }));
      employeesSheet.addRows(employeesData);
    }

    // Лист "Оборудование"
    const equipmentData = equipment.map(eq => ({
      'ID': eq.id,
      'Инвентарный номер': eq.inventoryNumber,
      'Наименование': eq.name,
      'Категория': eq.category || '',
      'Тип': eq.type,
      'Модель': eq.model || '',
      'Серийный номер': eq.serialNumber || '',
      'Производитель': eq.manufacturer || '',
      'Дата поступления': eq.purchaseDate ? eq.purchaseDate.toLocaleDateString('ru-RU') : '',
      'Цена (тг)': eq.price || 0,
      'Статус': eq.status,
      'Закреплен за': eq.assignedTo ? `${eq.assignedTo.lastName} ${eq.assignedTo.firstName}` : 'Не закреплен',
      'Отдел закрепления': eq.assignedTo?.department || '',
      'Описание': eq.description || '',
      'Дата создания': eq.createdAt.toLocaleDateString('ru-RU'),
      'Дата обновления': eq.updatedAt.toLocaleDateString('ru-RU')
    }));
    
    const equipmentSheet = workbook.addWorksheet('Оборудование');
    if (equipmentData.length > 0) {
      equipmentSheet.columns = Object.keys(equipmentData[0]).map(key => ({ header: key, key, width: 22 }));
      equipmentSheet.addRows(equipmentData);
    }

    // Лист "Акты"
    const actsData = acts.map(act => ({
      'ID': act.id,
      'Номер акта': act.actNumber,
      'Тип акта': act.actType,
      'Дата акта': act.actDate.toLocaleDateString('ru-RU'),
      'Получатель': act.receiver ? `${act.receiver.lastName} ${act.receiver.firstName}` : '',
      'Отдел получателя': act.receiver?.department || '',
      'Передано из': act.transferFrom || '',
      'Передал': act.transferBy || '',
      'Количество единиц': act.equipment.length,
      'Примечания': act.notes || '',
      'Дата создания': act.createdAt.toLocaleDateString('ru-RU')
    }));
    
    const actsSheet = workbook.addWorksheet('Акты');
    if (actsData.length > 0) {
      actsSheet.columns = Object.keys(actsData[0]).map(key => ({ header: key, key, width: 22 }));
      actsSheet.addRows(actsData);
    }

    // Сводка
    const summaryData = [
      { 'Показатель': 'Общее количество сотрудников', 'Значение': employees.length },
      { 'Показатель': 'Общее количество оборудования', 'Значение': equipment.length },
      { 'Показатель': 'Оборудование в использовании', 'Значение': equipment.filter(eq => eq.status === 'IN_USE').length },
      { 'Показатель': 'Доступное оборудование', 'Значение': equipment.filter(eq => eq.status === 'AVAILABLE').length },
      { 'Показатель': 'Оборудование в ремонте', 'Значение': equipment.filter(eq => eq.status === 'IN_REPAIR').length },
      { 'Показатель': 'Общая стоимость оборудования (тг)', 'Значение': equipment.reduce((sum, eq) => sum + (eq.price || 0), 0) },
      { 'Показатель': 'Количество актов', 'Значение': acts.length },
      { 'Показатель': 'Дата экспорта', 'Значение': new Date().toLocaleDateString('ru-RU') }
    ];
    
    const summarySheet = workbook.addWorksheet('Сводка');
    summarySheet.columns = [{ header: 'Показатель', key: 'Показатель', width: 40 }, { header: 'Значение', key: 'Значение', width: 20 }];
    summarySheet.addRows(summaryData);

    // Генерируем файл
    const fileName = `backup_${new Date().toISOString().split('T')[0]}.xlsx`;
    const buffer = await workbook.xlsx.writeBuffer();

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    
    log.info(`Excel экспорт завершен: ${fileName}`);
    res.send(buffer);

  } catch (error: any) {
    log.error('Ошибка экспорта Excel:', error.message);
    res.status(500).json({ error: 'Ошибка при экспорте данных' });
  }
});

// Импорт данных из JSON
router.post('/import/json', authMiddleware, adminOnly, async (req, res) => {
  try {
    log.info('Импорт данных из JSON');
    
    const backupData = req.body;
    
    // Валидация данных
    if (!backupData.employees || !backupData.equipment) {
      return res.status(400).json({ error: 'Неверный формат данных бэкапа' });
    }

    // Начинаем транзакцию для атомарного импорта
    const result = await prisma.$transaction(async (tx) => {
      let importedEmployees = 0;
      let importedEquipment = 0;
      let importedActs = 0;
      let skippedEmployees = 0;
      let skippedEquipment = 0;

      // Импортируем сотрудников
      for (const empData of backupData.employees) {
        try {
          // Проверяем существование по ИИН или имени/фамилии
          const existing = await tx.employee.findFirst({
            where: {
              OR: [
                { iin: empData.iin },
                {
                  AND: [
                    { firstName: empData.firstName },
                    { lastName: empData.lastName }
                  ]
                }
              ]
            }
          });

          if (!existing) {
            await tx.employee.create({
              data: {
                firstName: empData.firstName,
                lastName: empData.lastName,
                middleName: empData.middleName,
                position: empData.position,
                department: empData.department,
                phone: empData.phone,
                email: empData.email,
                iin: empData.iin
              }
            });
            importedEmployees++;
          } else {
            skippedEmployees++;
          }
        } catch (err) {
          log.warn(`Ошибка импорта сотрудника ${empData.firstName} ${empData.lastName}`);
          skippedEmployees++;
        }
      }

      // Импортируем оборудование
      for (const eqData of backupData.equipment) {
        try {
          const existing = await tx.equipment.findUnique({
            where: { inventoryNumber: eqData.inventoryNumber }
          });

          if (!existing) {
            await tx.equipment.create({
              data: {
                inventoryNumber: eqData.inventoryNumber,
                name: eqData.name,
                category: eqData.category,
                type: eqData.type,
                model: eqData.model,
                serialNumber: eqData.serialNumber,
                manufacturer: eqData.manufacturer,
                purchaseDate: eqData.purchaseDate ? new Date(eqData.purchaseDate) : null,
                price: eqData.price,
                status: eqData.status,
                description: eqData.description
              }
            });
            importedEquipment++;
          } else {
            skippedEquipment++;
          }
        } catch (err) {
          log.warn(`Ошибка импорта оборудования ${eqData.inventoryNumber}`);
          skippedEquipment++;
        }
      }

      // Импортируем акты (если есть)
      if (backupData.acts && Array.isArray(backupData.acts)) {
        for (const actData of backupData.acts) {
          try {
            const existing = await tx.act.findUnique({
              where: { actNumber: actData.actNumber }
            });

            if (!existing) {
              // Находим получателя
              const receiver = await tx.employee.findFirst({
                where: {
                  OR: [
                    {
                      AND: [
                        { firstName: actData.receiver?.firstName },
                        { lastName: actData.receiver?.lastName }
                      ]
                    }
                  ]
                }
              });

              if (receiver) {
                await tx.act.create({
                  data: {
                    actNumber: actData.actNumber,
                    actType: actData.actType,
                    actDate: new Date(actData.actDate),
                    receiverId: receiver.id,
                    transferFrom: actData.transferFrom,
                    transferBy: actData.transferBy,
                    notes: actData.notes
                  }
                });
                importedActs++;
              }
            }
          } catch (err) {
            log.warn(`Ошибка импорта акта ${actData.actNumber}`);
          }
        }
      }

      return {
        importedEmployees,
        importedEquipment,
        importedActs,
        skippedEmployees,
        skippedEquipment
      };
    });

    log.info(`Импорт завершен: сотрудников ${result.importedEmployees}, оборудования ${result.importedEquipment}`);
    
    res.json({
      success: true,
      message: 'Импорт данных успешно завершен',
      result
    });

  } catch (error: any) {
    log.error('Ошибка импорта JSON:', error.message);
    res.status(500).json({ error: 'Ошибка при импорте данных' });
  }
});

// Получение статистики для админ панели
router.get('/stats', authMiddleware, adminOnly, async (req, res) => {
  try {
    const employeesCount = await prisma.employee.count();
    const equipmentCount = await prisma.equipment.count();
    const actsCount = await prisma.act.count();
    const historyCount = await prisma.equipmentHistory.count();

    const equipmentByStatus = await prisma.equipment.groupBy({
      by: ['status'],
      _count: true
    });

    const equipmentByType = await prisma.equipment.groupBy({
      by: ['type'],
      _count: true
    });

    const totalValue = await prisma.equipment.aggregate({
      _sum: { price: true }
    });

    res.json({
      employees: employeesCount,
      equipment: equipmentCount,
      acts: actsCount,
      history: historyCount,
      equipmentByStatus: equipmentByStatus.reduce((acc, item) => {
        acc[item.status] = item._count;
        return acc;
      }, {} as Record<string, number>),
      equipmentByType: equipmentByType.reduce((acc, item) => {
        acc[item.type] = item._count;
        return acc;
      }, {} as Record<string, number>),
      totalValue: totalValue._sum.price || 0,
      lastBackupDate: new Date().toISOString()
    });

  } catch (error: any) {
    log.error('Ошибка получения статистики:', error.message);
    res.status(500).json({ error: 'Ошибка при получении статистики' });  
  }
});

// Импорт только сотрудников
router.post('/import/employees', authMiddleware, adminOnly, async (req, res) => {
  try {
    log.info('Импорт сотрудников из JSON');
    
    const data = req.body;
    const employees = data.employees || data;
    
    if (!Array.isArray(employees)) {
      return res.status(400).json({ error: 'Неверный формат данных. Ожидается массив сотрудников.' });
    }

    let imported = 0;
    let skipped = 0;

    for (const empData of employees) {
      try {
        const existing = await prisma.employee.findFirst({
          where: {
            OR: [
              ...(empData.iin ? [{ iin: empData.iin }] : []),
              {
                AND: [
                  { firstName: empData.firstName },
                  { lastName: empData.lastName }
                ]
              }
            ]
          }
        });

        if (!existing) {
          await prisma.employee.create({
            data: {
              firstName: empData.firstName,
              lastName: empData.lastName,
              middleName: empData.middleName || null,
              position: empData.position || 'Не указано',
              department: empData.department || 'Не указано',
              phone: empData.phone || null,
              email: empData.email || null,
              iin: empData.iin || null
            }
          });
          imported++;
        } else {
          skipped++;
        }
      } catch (err) {
        log.warn(`Ошибка импорта сотрудника ${empData.firstName} ${empData.lastName}`);
        skipped++;
      }
    }

    log.info(`Импорт сотрудников завершен: импортировано ${imported}, пропущено ${skipped}`);
    
    res.json({
      success: true,
      message: 'Импорт сотрудников завершен',
      result: { imported, skipped, total: employees.length }
    });

  } catch (error: any) {
    log.error('Ошибка импорта сотрудников:', error.message);
    res.status(500).json({ error: 'Ошибка при импорте сотрудников' });
  }
});

// Импорт только оборудования
router.post('/import/equipment', authMiddleware, adminOnly, async (req, res) => {
  try {
    log.info('Импорт оборудования из JSON');
    
    const data = req.body;
    const equipment = data.equipment || data;
    
    if (!Array.isArray(equipment)) {
      return res.status(400).json({ error: 'Неверный формат данных. Ожидается массив оборудования.' });
    }

    let imported = 0;
    let skipped = 0;

    for (const eqData of equipment) {
      try {
        const existing = await prisma.equipment.findUnique({
          where: { inventoryNumber: eqData.inventoryNumber }
        });

        if (!existing) {
          await prisma.equipment.create({
            data: {
              inventoryNumber: eqData.inventoryNumber,
              name: eqData.name,
              category: eqData.category || null,
              type: eqData.type || 'OTHER',
              model: eqData.model || null,
              serialNumber: eqData.serialNumber || null,
              manufacturer: eqData.manufacturer || null,
              purchaseDate: eqData.purchaseDate ? new Date(eqData.purchaseDate) : null,
              price: eqData.price || null,
              warrantyExpiry: eqData.warrantyExpiry ? new Date(eqData.warrantyExpiry) : null,
              status: eqData.status || 'AVAILABLE',
              description: eqData.description || null
            }
          });
          imported++;
        } else {
          skipped++;
        }
      } catch (err) {
        log.warn(`Ошибка импорта оборудования ${eqData.inventoryNumber}`);
        skipped++;
      }
    }

    log.info(`Импорт оборудования завершен: импортировано ${imported}, пропущено ${skipped}`);
    
    res.json({
      success: true,
      message: 'Импорт оборудования завершен',
      result: { imported, skipped, total: equipment.length }
    });

  } catch (error: any) {
    log.error('Ошибка импорта оборудования:', error.message);
    res.status(500).json({ error: 'Ошибка при импорте оборудования' });
  }
});

export default router;