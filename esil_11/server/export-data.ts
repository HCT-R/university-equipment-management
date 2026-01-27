import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

async function exportData() {
  console.log('Начинаю экспорт данных...');
  
  try {
    // Экспорт всех таблиц
    const users = await prisma.user.findMany();
    const employees = await prisma.employee.findMany();
    const equipment = await prisma.equipment.findMany();
    const equipmentImages = await prisma.equipmentImage.findMany();
    const equipmentHistory = await prisma.equipmentHistory.findMany();
    const acts = await prisma.act.findMany();
    const actEquipment = await prisma.actEquipment.findMany();

    const exportData = {
      exportDate: new Date().toISOString(),
      data: {
        users,
        employees,
        equipment,
        equipmentImages,
        equipmentHistory,
        acts,
        actEquipment,
      },
      counts: {
        users: users.length,
        employees: employees.length,
        equipment: equipment.length,
        equipmentImages: equipmentImages.length,
        equipmentHistory: equipmentHistory.length,
        acts: acts.length,
        actEquipment: actEquipment.length,
      }
    };

    const outputPath = path.join(__dirname, '..', 'database_backup.json');
    fs.writeFileSync(outputPath, JSON.stringify(exportData, null, 2), 'utf-8');
    
    console.log('✅ Экспорт завершён!');
    console.log('📁 Файл сохранён:', outputPath);
    console.log('\n📊 Статистика:');
    console.log(`   Пользователи: ${users.length}`);
    console.log(`   Сотрудники: ${employees.length}`);
    console.log(`   Оборудование: ${equipment.length}`);
    console.log(`   Изображения: ${equipmentImages.length}`);
    console.log(`   История: ${equipmentHistory.length}`);
    console.log(`   Акты: ${acts.length}`);
    console.log(`   Оборудование в актах: ${actEquipment.length}`);
    
  } catch (error) {
    console.error('❌ Ошибка экспорта:', error);
  } finally {
    await prisma.$disconnect();
  }
}

exportData();
