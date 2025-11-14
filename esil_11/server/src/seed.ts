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
