const { PrismaClient } = require('@prisma/client');
const fs = require('fs');

const prisma = new PrismaClient();

async function importData() {
  try {
    const backup = JSON.parse(fs.readFileSync('/app/database_backup.json', 'utf-8'));
    const { data } = backup;

    console.log('🗑️  Очищаю существующие данные...');
    await prisma.actEquipment.deleteMany();
    await prisma.equipmentHistory.deleteMany();
    await prisma.equipmentImage.deleteMany();
    await prisma.act.deleteMany();
    await prisma.equipment.deleteMany();
    await prisma.employee.deleteMany();

    console.log('👥 Импортирую сотрудников...');
    for (const e of data.employees) {
      await prisma.employee.create({ data: e });
    }

    console.log('🖥️  Импортирую оборудование...');
    for (const eq of data.equipment) {
      await prisma.equipment.create({ data: eq });
    }

    console.log('🖼️  Импортирую изображения...');
    if (data.equipmentImages) {
      for (const img of data.equipmentImages) {
        await prisma.equipmentImage.create({ data: img });
      }
    }

    console.log('📋 Импортирую акты...');
    for (const act of data.acts) {
      await prisma.act.create({ data: act });
    }

    console.log('📦 Импортирую связи актов с оборудованием...');
    for (const ae of data.actEquipment) {
      await prisma.actEquipment.create({ data: ae });
    }

    console.log('📜 Импортирую историю перемещений...');
    for (const h of data.equipmentHistory) {
      await prisma.equipmentHistory.create({ data: h });
    }

    console.log('\n✅ Импорт завершён успешно!');
    console.log(`📊 Импортировано из бэкапа от: ${backup.exportDate}`);
    console.log(`   - Сотрудники: ${data.employees.length}`);
    console.log(`   - Оборудование: ${data.equipment.length}`);
    console.log(`   - Акты: ${data.acts.length}`);
    
  } catch (error) {
    console.error('❌ Ошибка импорта:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

importData();
