import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

async function addEmployee() {
  try {
    console.log('👤 Добавление нового сотрудника...\n');

    // Проверяем существует ли сотрудник с таким ИИН
    const existing = await prisma.employee.findFirst({
      where: { iin: '991108450384' }
    });

    if (existing) {
      console.log('⚠️  Сотрудник с ИИН 991108450384 уже существует:');
      console.log(`   ${existing.lastName} ${existing.firstName} ${existing.middleName || ''}`);
      return;
    }

    // Добавляем нового сотрудника
    const newEmployee = await prisma.employee.create({
      data: {
        firstName: 'Тоқжан',
        lastName: 'Әбділдина',
        middleName: 'Бөрібекқызы',
        position: 'Преподаватель',
        department: 'Кафедра ИВТ',
        phone: '',
        email: '',
        iin: '991108450384',
      }
    });

    console.log('✅ Сотрудник успешно добавлен!');
    console.log(`📋 ${newEmployee.lastName} ${newEmployee.firstName} ${newEmployee.middleName || ''}`);
    console.log(`   Должность: ${newEmployee.position}`);
    console.log(`   Отдел: ${newEmployee.department}`);
    console.log(`   ИИН: ${newEmployee.iin}`);
    console.log(`   ID: ${newEmployee.id}\n`);

    // Показываем всех сотрудников
    console.log('👥 Все сотрудники в системе:');
    const allEmployees = await prisma.employee.findMany({
      include: {
        _count: {
          select: { equipment: true }
        }
      }
    });

    allEmployees.forEach((emp, index) => {
      console.log(`${index + 1}. ${emp.lastName} ${emp.firstName} ${emp.middleName || ''}`);
      console.log(`   Должность: ${emp.position}`);
      console.log(`   Отдел: ${emp.department}`);
      console.log(`   ИИН: ${emp.iin}`);
      console.log(`   Оборудования: ${emp._count.equipment} шт.`);
      console.log('');
    });

  } catch (error: any) {
    console.error('❌ Ошибка при добавлении сотрудника:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

addEmployee();