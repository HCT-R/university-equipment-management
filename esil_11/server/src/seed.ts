import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { log } from './utils/logger';

dotenv.config();

const prisma = new PrismaClient();

async function createTestUser() {
  try {
    log.info('Создание тестового пользователя...');
    
    const hashedPassword = await bcrypt.hash('admin123', 10);
    
    const existingUser = await prisma.user.findUnique({
      where: { email: 'admin@university.com' }
    });

    if (!existingUser) {
      const user = await prisma.user.create({
        data: {
          email: 'admin@university.com',
          password: hashedPassword,
          firstName: 'Админ',
          lastName: 'Системы',
          role: 'ADMIN',
        },
      });
      log.info('✅ Пользователь успешно создан!');
    } else {
      console.log('✅ Пользователь уже существует!');
    }

    log.info('\n📧 Email: admin@university.com');
    log.info('🔑 Пароль: admin123');
    
    // Создаем несколько сотрудников
    const employees = [
      {
        firstName: 'Жангир',
        lastName: 'Есенжолов',
        middleName: 'Габитович',
        position: 'Старший преподаватель',
        department: 'Кафедра ИВТ',
        phone: '+7 (777) 123-4567',
        iin: '920815301234',
      },
      {
        firstName: 'Айгерим',
        lastName: 'Нурланова',
        middleName: 'Серикқызы',
        position: 'Доцент',
        department: 'Кафедра СГД',
        phone: '+7 (777) 234-5678',
        iin: '850920401234',
      },
      {
        firstName: 'Дархан',
        lastName: 'Абдуллаев',
        middleName: 'Маратович',
        position: 'Системный администратор',
        department: 'Отдел ЦИТ',
        phone: '+7 (777) 345-6789',
        iin: '900105501234',
      },
      {
        firstName: 'Салтанат',
        lastName: 'Кенжебекова',
        middleName: 'Ерланқызы',
        position: 'Профессор',
        department: 'Кафедра ИВТ',
        phone: '+7 (777) 456-7890',
        iin: '750312601234',
      },
    ];

    console.log('\nСоздание сотрудников...');
    for (const empData of employees) {
      const existing = await prisma.employee.findFirst({
        where: {
          firstName: empData.firstName,
          lastName: empData.lastName,
        },
      });

      if (!existing) {
        await prisma.employee.create({ data: empData });
        console.log(`✅ Создан: ${empData.lastName} ${empData.firstName}`);
      } else {
        console.log(`ℹ️  Уже существует: ${empData.lastName} ${empData.firstName}`);
      }
    }

    // Создаем оборудование
    const equipment = [
      {
        inventoryNumber: 'LAP-001',
        name: 'Dell Latitude 5420',
        category: 'Ноутбуки',
        type: 'LAPTOP' as const,
        model: 'Latitude 5420',
        manufacturer: 'Dell',
        serialNumber: 'DL5420-2023-001',
        purchaseDate: new Date('2023-01-15'),
        price: 450000,
        status: 'AVAILABLE' as const,
        description: 'Ноутбук для преподавателей',
      },
      {
        inventoryNumber: 'LAP-002',
        name: 'HP ProBook 450',
        category: 'Ноутбуки',
        type: 'LAPTOP' as const,
        model: 'ProBook 450 G8',
        manufacturer: 'HP',
        serialNumber: 'HP450-2023-002',
        purchaseDate: new Date('2023-02-20'),
        price: 380000,
        status: 'AVAILABLE' as const,
        description: 'Ноутбук для административных работников',
      },
      {
        inventoryNumber: 'LAP-003',
        name: 'Lenovo ThinkPad E14',
        category: 'Ноутбуки',
        type: 'LAPTOP' as const,
        model: 'ThinkPad E14 Gen 3',
        manufacturer: 'Lenovo',
        serialNumber: 'TP14-2023-003',
        purchaseDate: new Date('2023-03-10'),
        price: 420000,
        status: 'IN_USE' as const,
        description: 'Ноутбук для разработки',
      },
      {
        inventoryNumber: 'PC-001',
        name: 'Dell OptiPlex 7080',
        category: 'Компьютеры',
        type: 'DESKTOP' as const,
        model: 'OptiPlex 7080',
        manufacturer: 'Dell',
        serialNumber: 'OP7080-2023-001',
        purchaseDate: new Date('2023-01-25'),
        price: 350000,
        status: 'AVAILABLE' as const,
        description: 'Настольный компьютер для офиса',
      },
      {
        inventoryNumber: 'PC-002',
        name: 'HP EliteDesk 800',
        category: 'Компьютеры',
        type: 'DESKTOP' as const,
        model: 'EliteDesk 800 G6',
        manufacturer: 'HP',
        serialNumber: 'ED800-2023-002',
        purchaseDate: new Date('2023-02-15'),
        price: 400000,
        status: 'AVAILABLE' as const,
        description: 'Мощный настольный ПК',
      },
      {
        inventoryNumber: 'PRN-001',
        name: 'HP LaserJet Pro M404dn',
        category: 'Оргтехника',
        type: 'PRINTER' as const,
        model: 'LaserJet Pro M404dn',
        manufacturer: 'HP',
        serialNumber: 'LJ404-2023-001',
        purchaseDate: new Date('2023-01-10'),
        price: 150000,
        status: 'AVAILABLE' as const,
        description: 'Лазерный принтер для документов',
      },
      {
        inventoryNumber: 'PRN-002',
        name: 'Canon PIXMA G3415',
        category: 'Оргтехника',
        type: 'PRINTER' as const,
        model: 'PIXMA G3415',
        manufacturer: 'Canon',
        serialNumber: 'PX3415-2023-001',
        purchaseDate: new Date('2023-02-05'),
        price: 95000,
        status: 'AVAILABLE' as const,
        description: 'МФУ с СНПЧ',
      },
      {
        inventoryNumber: 'MON-001',
        name: 'Dell P2422H',
        category: 'Мониторы',
        type: 'MONITOR' as const,
        model: 'P2422H',
        manufacturer: 'Dell',
        serialNumber: 'P2422-2023-001',
        purchaseDate: new Date('2023-01-20'),
        price: 85000,
        status: 'AVAILABLE' as const,
        description: 'Монитор 24" Full HD',
      },
      {
        inventoryNumber: 'SD-001',
        name: 'Steam Deck',
        category: 'Портативные устройства',
        type: 'OTHER' as const,
        model: 'Steam Deck 512GB',
        manufacturer: 'Valve',
        serialNumber: 'SD512-2023-001',
        purchaseDate: new Date('2023-06-01'),
        price: 250000,
        status: 'AVAILABLE' as const,
        description: 'Портативная игровая консоль для тестирования игр',
      },
    ];

    console.log('\nСоздание оборудования...');
    for (const eqData of equipment) {
      const existing = await prisma.equipment.findUnique({
        where: { inventoryNumber: eqData.inventoryNumber },
      });

      if (!existing) {
        await prisma.equipment.create({ data: eqData });
        console.log(`✅ Создано: ${eqData.name} (${eqData.inventoryNumber})`);
      } else {
        console.log(`ℹ️  Уже существует: ${eqData.name} (${eqData.inventoryNumber})`);
      }
    }

    console.log('\n✅ База данных успешно заполнена!');
    console.log(`📊 Сотрудников: ${employees.length}`);
    console.log(`💻 Единиц оборудования: ${equipment.length}`);
  } catch (error: any) {
    if (error.code === 'P2002') {
      console.log('✅ Пользователь уже существует!');
      console.log('\n📧 Email: admin@university.com');
      console.log('🔑 Пароль: admin123');
    } else {
      log.error('❌ Ошибка:', error.message);
    }
  } finally {
    await prisma.$disconnect();
  }
}

createTestUser();
