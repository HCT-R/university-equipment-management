import { Router } from 'express';
import OpenAI from 'openai';
import { prisma } from '../index';
import { authMiddleware } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { aiQuerySchema } from '../schemas/validation.schemas';
import logger from '../utils/logger';
const router = Router();

// Инициализация OpenAI (если нет ключа, используем mock)
const openai = process.env.OPENAI_API_KEY 
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;
const openaiModel = process.env.OPENAI_MODEL || 'gpt-5-mini';

router.use(authMiddleware);

// Функции для работы с БД
async function getAvailableEquipment(type?: string) {
  const where: any = { status: 'AVAILABLE' };
  if (type) {
    where.type = type.toUpperCase();
  }
  return await prisma.equipment.findMany({
    where,
    include: { assignedTo: true },
  });
}

async function getEquipmentByEmployee(employeeName: string) {
  const nameParts = employeeName.toLowerCase().split(' ');
  const employees = await prisma.employee.findMany({
    where: {
      OR: [
        { firstName: { contains: nameParts[0], mode: 'insensitive' } },
        { lastName: { contains: nameParts[0], mode: 'insensitive' } },
        { middleName: { contains: nameParts[0], mode: 'insensitive' } },
      ],
    },
    include: {
      equipment: true,
    },
  });

  return employees;
}

async function getEquipmentByStatus(status: string) {
  return await prisma.equipment.findMany({
    where: { status: status.toUpperCase().replace(' ', '_') as any },
    include: { assignedTo: true },
  });
}

async function getEquipmentStats() {
  const total = await prisma.equipment.count();
  const available = await prisma.equipment.count({ where: { status: 'AVAILABLE' } });
  const inUse = await prisma.equipment.count({ where: { status: 'IN_USE' } });
  const inRepair = await prisma.equipment.count({ where: { status: 'IN_REPAIR' } });
  const retired = await prisma.equipment.count({ where: { status: 'RETIRED' } });

  return { total, available, inUse, inRepair, retired };
}

async function getAllEmployees() {
  return await prisma.employee.findMany({
    include: {
      equipment: true,
    },
  });
}

// Функция для обработки запроса через AI или правила
async function processQuery(query: string) {
  const lowerQuery = query.toLowerCase();

  // Простые правила для базовых запросов
  if (lowerQuery.includes('доступн') && (lowerQuery.includes('ноутбук') || lowerQuery.includes('laptop'))) {
    const equipment = await getAvailableEquipment('LAPTOP');
    return {
      type: 'equipment_list',
      data: equipment,
      message: `Найдено ${equipment.length} доступных ноутбуков`,
    };
  }

  if (lowerQuery.includes('доступн') && (lowerQuery.includes('принтер') || lowerQuery.includes('printer'))) {
    const equipment = await getAvailableEquipment('PRINTER');
    return {
      type: 'equipment_list',
      data: equipment,
      message: `Найдено ${equipment.length} доступных принтеров`,
    };
  }

  if (lowerQuery.includes('доступн')) {
    const equipment = await getAvailableEquipment();
    return {
      type: 'equipment_list',
      data: equipment,
      message: `Найдено ${equipment.length} единиц доступного оборудования`,
    };
  }

  if (lowerQuery.includes('оборудование') && lowerQuery.includes('закрепл')) {
    // Извлекаем имя из запроса
    const words = query.split(' ');
    const nameWords = words.filter(w => w.length > 2 && !['оборудование', 'закрепленное', 'какое', 'за'].includes(w.toLowerCase()));
    
    if (nameWords.length > 0) {
      const employees = await getEquipmentByEmployee(nameWords.join(' '));
      if (employees.length > 0) {
        return {
          type: 'employee_equipment',
          data: employees,
          message: `Найдено ${employees.length} сотрудника(ов)`,
        };
      }
    }
  }

  if (lowerQuery.includes('статистик') || lowerQuery.includes('сколько')) {
    const stats = await getEquipmentStats();
    return {
      type: 'stats',
      data: stats,
      message: `Статистика оборудования`,
    };
  }

  if (lowerQuery.includes('сотрудник')) {
    const employees = await getAllEmployees();
    return {
      type: 'employee_list',
      data: employees,
      message: `Найдено ${employees.length} сотрудников`,
    };
  }

  // Если правила не сработали и есть OpenAI
  if (openai) {
    try {
      const response = await openai.responses.create({
        model: openaiModel,
        input: [
          {
            role: 'system',
            content: `Ты - AI-ассистент системы учета оборудования университета. 
            Отвечай кратко и по делу на русском языке.
            Если нужна информация из базы данных, скажи что нужно уточнить запрос.`,
          },
          {
            role: 'user',
            content: query,
          },
        ],
        max_output_tokens: 200,
      });

      return {
        type: 'ai_response',
        message: response.output_text,
      };
    } catch (error: any) {
      logger.error('OpenAI error:', {
        query: query?.substring(0, 100),
        error: error.message
      });
    }
  }

  // Если ничего не подошло
  return {
    type: 'unknown',
    message: 'Извините, я не понял ваш запрос. Попробуйте спросить:\n' +
      '- "Какие ноутбуки доступны?"\n' +
      '- "Какое оборудование закреплено за [имя сотрудника]?"\n' +
      '- "Покажи статистику"\n' +
      '- "Список всех сотрудников"',
  };
}

// Endpoint для AI-ассистента
router.post('/query', validateBody(aiQuerySchema), async (req, res) => {
  try {
    const { query } = req.body;

    const result = await processQuery(query);
    res.json(result);
  } catch (error: any) {
    logger.error('AI Assistant error:', {
      query: req.body.query?.substring(0, 100),
      error: error.message
    });
    res.status(500).json({ error: 'Ошибка при обработке запроса' });
  }
});

export default router;
