import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { log } from './utils/logger';

dotenv.config();

const prisma = new PrismaClient();

async function createTestUser() {
  try {
    // Очищаем старые данные
    console.log('🗑️ Очистка базы данных...');
    await prisma.equipmentHistory.deleteMany({});
    await prisma.equipment.deleteMany({});
    await prisma.employee.deleteMany({});
    console.log('✅ База очищена');

    log.info('Создание администратора...');
    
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
      log.info('✅ Администратор создан!');
    } else {
      console.log('✅ Администратор уже существует!');
    }

    log.info('\n📧 Email: admin@university.com');
    log.info('🔑 Пароль: admin123');
    
    // Оригинальные сотрудники
    const employees = [
      {
        firstName: 'Тамирис',
        lastName: 'Мухаммедова',
        middleName: '',
        position: 'Преподаватель',
        department: 'Кафедра ИВТ',
        phone: '+7 (777) 111-2233',
        iin: '950101401234',
      },
      {
        firstName: 'Алия',
        lastName: 'Садыкова', 
        middleName: '',
        position: 'Старший преподаватель',
        department: 'Кафедра ИВТ',
        phone: '+7 (777) 444-5566',
        iin: '920305501234',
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

    // Оригинальное оборудование
    const equipment = [
      {
        inventoryNumber: 'LAP-001',
        name: 'Lenovo Ideapad S 340',
        category: 'Ноутбуки',
        type: 'LAPTOP' as const,
        model: 'Ideapad S 340',
        manufacturer: 'Lenovo',
        serialNumber: 'LNV-S340-2024',
        purchaseDate: new Date('2024-01-15'),
        price: 320000,
        status: 'IN_USE' as const,
        description: 'Рабочий ноутбук для преподавателей',
      },
      {
        inventoryNumber: 'AUD-001', 
        name: 'Lenovo Наушники',
        category: 'Аудиотехника',
        type: 'OTHER' as const,
        model: 'Lenovo Wireless Headphones',
        manufacturer: 'Lenovo',
        serialNumber: 'LNV-WH-2024',
        purchaseDate: new Date('2024-01-20'),
        price: 25000,
        status: 'IN_USE' as const,
        description: 'Беспроводные наушники для работы',
      },
    ];

    console.log('\nСоздание оборудования...');
    const createdEquipment = [];
    for (const eqData of equipment) {
      const created = await prisma.equipment.create({ data: eqData });
      createdEquipment.push(created);
      console.log(`✅ Создано: ${eqData.name} (${eqData.inventoryNumber})`);
    }

    // Закрепляем оборудование за сотрудниками
    console.log('\nЗакрепление оборудования...');
    const createdEmployees = await prisma.employee.findMany();
    
    // Тамирис получает ноутбук S 340
    const tamiris = createdEmployees.find(emp => emp.firstName === 'Тамирис');
    const laptop = createdEquipment.find(eq => eq.inventoryNumber === 'LAP-001');
    
    if (tamiris && laptop) {
      await prisma.equipment.update({
        where: { id: laptop.id },
        data: { 
          assignedToId: tamiris.id,
          status: 'IN_USE'
        }
      });
      
      await prisma.equipmentHistory.create({
        data: {
          equipmentId: laptop.id,
          action: 'ASSIGNED',
          employeeId: tamiris.id,
          notes: 'Закреплен за сотрудником при инициализации системы'
        }
      });
      console.log(`✅ Ноутбук S 340 закреплен за ${tamiris.firstName}`);
    }

    // Алия получает наушники
    const aliya = createdEmployees.find(emp => emp.firstName === 'Алия');
    const headphones = createdEquipment.find(eq => eq.inventoryNumber === 'AUD-001');
    
    if (aliya && headphones) {
      await prisma.equipment.update({
        where: { id: headphones.id },
        data: { 
          assignedToId: aliya.id,
          status: 'IN_USE'
        }
      });
      
      await prisma.equipmentHistory.create({
        data: {
          equipmentId: headphones.id,
          action: 'ASSIGNED',
          employeeId: aliya.id,
          notes: 'Закреплены за сотрудником при инициализации системы'
        }
      });
      console.log(`✅ Наушники Lenovo закреплены за ${aliya.firstName}`);
    }

    console.log('\n✅ База данных восстановлена!');
    console.log(`👥 Сотрудников: ${employees.length}`);
    console.log(`💻 Единиц оборудования: ${equipment.length}`);
    console.log('📋 Оборудование закреплено за сотрудниками');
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
