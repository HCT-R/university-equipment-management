import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

async function importData() {
  const backupPath = path.join(__dirname, '..', 'database_backup.json');
  
  if (!fs.existsSync(backupPath)) {
    console.error('❌ Файл database_backup.json не найден!');
    process.exit(1);
  }

  console.log('📥 Начинаю импорт данных из', backupPath);
  
  const backup = JSON.parse(fs.readFileSync(backupPath, 'utf-8'));
  const { data } = backup;

  try {
    // Очищаем таблицы в правильном порядке (с учётом foreign keys)
    console.log('🗑️  Очищаю существующие данные...');
    await prisma.actEquipment.deleteMany();
    await prisma.equipmentHistory.deleteMany();
    await prisma.equipmentImage.deleteMany();
    await prisma.act.deleteMany();
    await prisma.equipment.deleteMany();
    await prisma.employee.deleteMany();
    await prisma.user.deleteMany();

    // Импортируем в правильном порядке
    console.log('👤 Импортирую пользователей...');
    for (const user of data.users) {
      await prisma.user.create({ data: user });
    }

    console.log('👥 Импортирую сотрудников...');
    for (const employee of data.employees) {
      await prisma.employee.create({ data: employee });
    }

    console.log('🖥️  Импортирую оборудование...');
    for (const eq of data.equipment) {
      await prisma.equipment.create({ data: eq });
    }

    console.log('🖼️  Импортирую изображения...');
    for (const img of data.equipmentImages) {
      await prisma.equipmentImage.create({ data: img });
    }

    console.log('📋 Импортирую акты...');
    for (const act of data.acts) {
      await prisma.act.create({ data: act });
    }

    console.log('📦 Импортирую оборудование в актах...');
    for (const ae of data.actEquipment) {
      await prisma.actEquipment.create({ data: ae });
    }

    console.log('📜 Импортирую историю...');
    for (const h of data.equipmentHistory) {
      await prisma.equipmentHistory.create({ data: h });
    }

    console.log('\n✅ Импорт завершён успешно!');
    console.log(`📊 Импортировано из бэкапа от: ${backup.exportDate}`);
    
  } catch (error) {
    console.error('❌ Ошибка импорта:', error);
  } finally {
    await prisma.$disconnect();
  }
}

importData();
