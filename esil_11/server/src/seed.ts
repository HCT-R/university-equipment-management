import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

async function createTestUser() {
  try {
    console.log('Создание тестового пользователя...');
    
    const hashedPassword = await bcrypt.hash('admin123', 10);
    
    const user = await prisma.user.create({
      data: {
        email: 'admin@university.com',
        password: hashedPassword,
        firstName: 'Админ',
        lastName: 'Системы',
        role: 'ADMIN',
      },
    });

    console.log('✅ Пользователь успешно создан!');
    console.log('\n📧 Email: admin@university.com');
    console.log('🔑 Пароль: admin123');
    console.log('👤 Роль: ADMIN');
    console.log('\nID:', user.id);
    
    // Создать тестового сотрудника (если не существует)
    const existingEmployee = await prisma.employee.findFirst({
      where: {
        firstName: 'Жангир',
        lastName: 'Есенжолов',
        middleName: 'Габитович',
      },
    });

    if (!existingEmployee) {
      const employee = await prisma.employee.create({
        data: {
          firstName: 'Жангир',
          lastName: 'Есенжолов',
          middleName: 'Габитович',
          position: 'Сотрудник',
          department: 'Кафедра ИВТ',
          phone: '98985',
        },
      });
      console.log('✅ Тестовый сотрудник создан:', employee.id);
    } else {
      console.log('✅ Тестовый сотрудник уже существует');
    }

    // Создать тестовое оборудование (если не существует)
    const existingEquipment = await prisma.equipment.findFirst({
      where: { name: 'steam deck' },
    });

    if (!existingEquipment) {
      const equipment = await prisma.equipment.create({
        data: {
          inventoryNumber: '98985',
          name: 'steam deck',
          category: 'Ноут',
          type: 'LAPTOP',
          model: 'steam deck',
          status: 'AVAILABLE',
          price: 0,
        },
      });
      console.log('✅ Тестовое оборудование создано:', equipment.id);
    } else {
      console.log('✅ Тестовое оборудование уже существует');
    }
  } catch (error: any) {
    if (error.code === 'P2002') {
      console.log('✅ Пользователь уже существует!');
      console.log('\n📧 Email: admin@university.com');
      console.log('🔑 Пароль: admin123');
    } else {
      console.error('❌ Ошибка:', error.message);
    }
  } finally {
    await prisma.$disconnect();
  }
}

createTestUser();
