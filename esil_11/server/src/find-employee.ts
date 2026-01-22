import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

async function findEmployee() {
  try {
    console.log('🔍 Поиск сотрудника: Койбагарова Алия Жиенбаевна\n');

    // Поиск по разным вариантам
    const searchQueries = [
      // Точный поиск
      { 
        firstName: 'Алия', 
        lastName: 'Койбагарова',
        middleName: 'Жиенбаевна' 
      },
      // Поиск по фамилии и имени
      { 
        firstName: 'Алия', 
        lastName: 'Койбагарова'
      },
      // Поиск только по фамилии Койбагарова
      { 
        lastName: 'Койбагарова'
      },
      // Поиск только по имени Алия
      { 
        firstName: 'Алия'
      }
    ];

    let found = false;
    
    for (let i = 0; i < searchQueries.length; i++) {
      const query = searchQueries[i];
      console.log(`🔍 Поиск ${i + 1}: ${JSON.stringify(query)}`);
      
      const employees = await prisma.employee.findMany({
        where: query,
        include: {
          equipment: true,
          _count: {
            select: { equipment: true }
          }
        }
      });

      if (employees.length > 0) {
        found = true;
        console.log(`✅ Найдено ${employees.length} сотрудник(ов):`);
        
        employees.forEach((emp, index) => {
          console.log(`\n${index + 1}. 📋 ${emp.lastName} ${emp.firstName} ${emp.middleName || ''}`);
          console.log(`   ID: ${emp.id}`);
          console.log(`   Должность: ${emp.position}`);
          console.log(`   Отдел: ${emp.department}`);
          console.log(`   Телефон: ${emp.phone || 'не указан'}`);
          console.log(`   Email: ${emp.email || 'не указан'}`);
          console.log(`   ИИН: ${emp.iin || 'не указан'}`);
          console.log(`   Оборудования: ${emp._count.equipment} шт.`);
          
          if (emp.equipment.length > 0) {
            console.log('   🔧 Закрепленное оборудование:');
            emp.equipment.forEach(eq => {
              console.log(`     - ${eq.name} (${eq.inventoryNumber}) - ${eq.status}`);
            });
          }
        });
        break;
      } else {
        console.log('❌ Не найдено');
      }
    }

    if (!found) {
      console.log('\n❌ Сотрудник "Койбагарова Алия Жиенбаевна" не найден в базе данных');
      
      // Показываем всех сотрудников с именем Алия
      console.log('\n👥 Все сотрудники с именем "Алия":');
      const aliyaEmployees = await prisma.employee.findMany({
        where: {
          firstName: {
            contains: 'Алия',
            mode: 'insensitive'
          }
        },
        include: {
          _count: {
            select: { equipment: true }
          }
        }
      });

      if (aliyaEmployees.length > 0) {
        aliyaEmployees.forEach((emp, index) => {
          console.log(`${index + 1}. ${emp.lastName} ${emp.firstName} ${emp.middleName || ''}`);
          console.log(`   ИИН: ${emp.iin || 'не указан'}`);
          console.log(`   Оборудования: ${emp._count.equipment} шт.`);
        });
      } else {
        console.log('❌ Сотрудников с именем "Алия" не найдено');
      }

      // Показываем всех сотрудников
      console.log('\n👥 Все сотрудники в системе:');
      const allEmployees = await prisma.employee.findMany({
        include: {
          _count: {
            select: { equipment: true }
          }
        }
      });

      allEmployees.forEach((emp, index) => {
        console.log(`${index + 1}. ${emp.lastName} ${emp.firstName} ${emp.middleName || ''}`);
        console.log(`   ИИН: ${emp.iin || 'не указан'}`);
        console.log(`   Оборудования: ${emp._count.equipment} шт.`);
        console.log('');
      });
    }

  } catch (error: any) {
    console.error('❌ Ошибка при поиске:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

findEmployee();