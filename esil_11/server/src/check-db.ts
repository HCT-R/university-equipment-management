import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

async function checkDatabase() {
  try {
    console.log('🔍 Проверка содержимого базы данных...\n');

    // Проверяем сотрудников
    console.log('👥 СОТРУДНИКИ:');
    const employees = await prisma.employee.findMany({
      include: {
        equipment: true,
        _count: {
          select: { equipment: true }
        }
      }
    });
    
    if (employees.length === 0) {
      console.log('❌ Сотрудников не найдено');
    } else {
      employees.forEach(emp => {
        console.log(`📋 ${emp.lastName} ${emp.firstName} ${emp.middleName || ''}`);
        console.log(`   Должность: ${emp.position}`);
        console.log(`   Отдел: ${emp.department}`);
        console.log(`   Оборудования: ${emp._count.equipment} шт.`);
        if (emp.equipment.length > 0) {
          emp.equipment.forEach(eq => {
            console.log(`   🔧 ${eq.name} (${eq.inventoryNumber}) - ${eq.status}`);
          });
        }
        console.log('');
      });
    }

    // Проверяем оборудование
    console.log('\n💻 ОБОРУДОВАНИЕ:');
    const equipment = await prisma.equipment.findMany({
      include: {
        assignedTo: true
      }
    });

    if (equipment.length === 0) {
      console.log('❌ Оборудование не найдено');
    } else {
      equipment.forEach(eq => {
        console.log(`🔧 ${eq.name} (${eq.inventoryNumber})`);
        console.log(`   Модель: ${eq.model}`);
        console.log(`   Производитель: ${eq.manufacturer}`);
        console.log(`   Статус: ${eq.status}`);
        console.log(`   Цена: ${eq.price?.toLocaleString()} тг`);
        if (eq.assignedTo) {
          console.log(`   Закреплен за: ${eq.assignedTo.lastName} ${eq.assignedTo.firstName}`);
        } else {
          console.log('   Не закреплен');
        }
        console.log('');
      });
    }

    // Проверяем акты
    console.log('\n📄 АКТЫ:');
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

    if (acts.length === 0) {
      console.log('❌ Актов не найдено');
    } else {
      acts.forEach(act => {
        console.log(`📄 Акт №${act.actNumber}`);
        console.log(`   Дата: ${act.actDate.toLocaleDateString('ru-RU')}`);
        console.log(`   Тип: ${act.actType}`);
        console.log(`   Получатель: ${act.receiver?.lastName} ${act.receiver?.firstName}`);
        console.log(`   Оборудование: ${act.equipment.length} единиц`);
        act.equipment.forEach(actEq => {
          console.log(`     - ${actEq.equipment.name} (${actEq.equipment.inventoryNumber}) x${actEq.quantity}`);
        });
        if (act.notes) {
          console.log(`   Примечания: ${act.notes}`);
        }
        console.log('');
      });
    }

    // Проверяем историю оборудования
    console.log('\n📊 ИСТОРИЯ ОБОРУДОВАНИЯ:');
    const history = await prisma.equipmentHistory.findMany({
      include: {
        equipment: true,
        employee: true
      },
      orderBy: {
        date: 'desc'
      }
    });

    if (history.length === 0) {
      console.log('❌ История не найдена');
    } else {
      history.forEach(h => {
        console.log(`📊 ${h.date.toLocaleDateString('ru-RU')} - ${h.action}`);
        console.log(`   Оборудование: ${h.equipment.name} (${h.equipment.inventoryNumber})`);
        if (h.employee) {
          console.log(`   Сотрудник: ${h.employee.lastName} ${h.employee.firstName}`);
        }
        if (h.notes) {
          console.log(`   Заметки: ${h.notes}`);
        }
        console.log('');
      });
    }

    console.log('✅ Проверка завершена');

  } catch (error: any) {
    console.error('❌ Ошибка:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

checkDatabase();