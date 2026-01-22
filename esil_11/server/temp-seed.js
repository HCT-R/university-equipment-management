const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

async function seed() {
  const prisma = new PrismaClient();
  try {
    const hashedPassword = await bcrypt.hash('admin123', 10);
    const user = await prisma.user.upsert({
      where: { email: 'admin@university.com' },
      update: {},
      create: {
        email: 'admin@university.com',
        password: hashedPassword,
        firstName: 'Администратор',
        lastName: 'Системы',
        role: 'ADMIN'
      }
    });
    console.log('Admin created:', user.email);
  } catch (e) {
    console.error('Error:', e.message);
  } finally {
    await prisma.$disconnect();
  }
}
seed();
