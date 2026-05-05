import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import logger from './utils/logger';

const prisma = new PrismaClient();

async function createAdminUser() {
  try {
    logger.info('Creating default admin user...');

    const hashedPassword = await bcrypt.hash('admin123', 10);
    const user = await prisma.user.upsert({
      where: { email: 'admin@university.com' },
      update: {},
      create: {
        email: 'admin@university.com',
        password: hashedPassword,
        firstName: 'Admin',
        lastName: 'System',
        role: 'ADMIN',
      },
    });

    logger.info('Default admin user is ready', {
      email: user.email,
      role: user.role,
    });
    logger.info('Password: admin123');
  } catch (error: any) {
    logger.error('Failed to create default admin user', {
      error: error.message,
    });
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

createAdminUser();
