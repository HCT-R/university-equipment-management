import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import QRCode from 'qrcode';
import { prisma } from '../index';
import { authMiddleware, loadPermissions, requirePermission } from '../middleware/auth.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { createEquipmentSchema, updateEquipmentSchema, assignEquipmentSchema } from '../schemas/validation.schemas';
import logger from '../utils/logger';
import { PATHS, getEquipmentImagePath, ensureDirectoryExists } from '../utils/paths';

const router = Router();

// Генерация QR-кода (base64 data URL) из инвентарного номера
async function generateQRDataUrl(inventoryNumber: string): Promise<string> {
  return QRCode.toDataURL(inventoryNumber, {
    width: 300,
    margin: 1,
    errorCorrectionLevel: 'H',
  });
}

// Настройка multer для загрузки изображений
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    ensureDirectoryExists(PATHS.equipmentUploads);
    cb(null, PATHS.equipmentUploads);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (extname && mimetype) {
      cb(null, true);
    } else {
      cb(new Error('Только изображения разрешены (jpeg, jpg, png, gif, webp)'));
    }
  },
});

router.use(authMiddleware);

// Получить все оборудование
router.get('/', async (req, res) => {
  try {
    const { status, type, assignedToId, sort } = req.query;
    
    const where: any = {};
    if (status) where.status = status;
    if (type) where.type = type;
    if (assignedToId) where.assignedToId = assignedToId;

    // Поддерживаем сортировку по дате создания: newest (по умолчанию) или oldest
    const orderBy: any = {};
    if (sort === 'oldest') {
      orderBy.createdAt = 'asc';
    } else {
      orderBy.createdAt = 'desc';
    }

    const equipment = await prisma.equipment.findMany({
      where,
      orderBy,
      include: {
        assignedTo: true,
        history: {
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
      },
    });
    res.json(equipment);
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при получении оборудования' });
  }
});

// Получить оборудование по ID
router.get('/:id', async (req, res) => {
  try {
    const equipment = await prisma.equipment.findUnique({
      where: { id: req.params.id },
      include: {
        assignedTo: true,
        images: {
          orderBy: { createdAt: 'asc' },
        },
        history: {
          orderBy: { createdAt: 'desc' },
          include: {
            employee: true,
            act: {
              include: {
                receiver: true,
              },
            },
          },
        },
      },
    });
    
    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }
    
    res.json(equipment);
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при получении оборудования' });
  }
});

// Получить оборудование по инвентарному номеру (для сканирования QR)
router.get('/by-inventory/:inventoryNumber', async (req, res) => {
  try {
    const inventoryNumber = req.params.inventoryNumber.trim();
    const equipment = await prisma.equipment.findUnique({
      where: { inventoryNumber },
      include: {
        assignedTo: true,
        images: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование с данным инвентарным номером не найдено' });
    }

    res.json(equipment);
  } catch (error: any) {
    logger.error('Get equipment by inventory number error:', { error: error.message });
    res.status(500).json({ error: 'Ошибка при поиске оборудования' });
  }
});

// Получить QR-код оборудования (из БД, при отсутствии — генерирует и сохраняет)
router.get('/:id/qr', async (req, res) => {
  try {
    const { format } = req.query;
    const equipment = await prisma.equipment.findUnique({
      where: { id: req.params.id },
      select: { id: true, inventoryNumber: true, name: true, model: true, qrCode: true },
    });

    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }

    // Если QR ещё не сохранён — генерируем и сохраняем (backfill on read)
    let qrDataUrl = equipment.qrCode;
    if (!qrDataUrl) {
      qrDataUrl = await generateQRDataUrl(equipment.inventoryNumber);
      await prisma.equipment.update({
        where: { id: equipment.id },
        data: { qrCode: qrDataUrl },
      });
    }

    if (format === 'svg') {
      const svg = await QRCode.toString(equipment.inventoryNumber, {
        type: 'svg',
        margin: 1,
        width: 300,
        errorCorrectionLevel: 'H',
      });
      res.setHeader('Content-Type', 'image/svg+xml');
      return res.send(svg);
    }

    res.json({
      qrDataUrl,
      inventoryNumber: equipment.inventoryNumber,
      name: equipment.name,
      model: equipment.model,
    });
  } catch (error: any) {
    logger.error('QR generation error:', { equipmentId: req.params.id, error: error.message });
    res.status(500).json({ error: 'Ошибка при генерации QR-кода' });
  }
});

// Создать оборудование
router.post(
  '/',
  loadPermissions,
  requirePermission('canAddEquipment', 'No permission to add equipment'),
  validateBody(createEquipmentSchema),
  async (req, res) => {
  try {
    console.log('📝 Creating equipment:', req.body);

    // Генерируем QR-код на основе инвентарного номера
    const qrCode = await generateQRDataUrl(req.body.inventoryNumber);

    const equipment = await prisma.equipment.create({
      data: {
        ...req.body,
        qrCode,
      },
    });

    // Добавить запись в историю
    await prisma.equipmentHistory.create({
      data: {
        equipmentId: equipment.id,
        action: 'CREATED',
        date: new Date(),
        notes: 'Оборудование добавлено в систему',
      },
    });

    console.log('✅ Equipment created:', equipment.id);
    res.status(201).json(equipment);
  } catch (error: any) {
    console.error('❌ Error creating equipment:', error);
    logger.error('Equipment creation error:', {
      error: error.message,
      stack: error.stack,
      body: req.body,
    });
    res.status(500).json({ error: 'Ошибка при создании оборудования', details: error.message });
  }
  }
);

// Обновить оборудование
router.put('/:id', validateBody(updateEquipmentSchema), async (req, res) => {
  try {
    const updateData = { ...req.body };

    // Если инвентарный номер изменяется — регенерируем QR-код
    if (updateData.inventoryNumber) {
      const existing = await prisma.equipment.findUnique({
        where: { id: req.params.id },
        select: { inventoryNumber: true },
      });
      if (existing && existing.inventoryNumber !== updateData.inventoryNumber) {
        updateData.qrCode = await generateQRDataUrl(updateData.inventoryNumber);
      }
    }

    const equipment = await prisma.equipment.update({
      where: { id: req.params.id },
      data: updateData,
    });

    // Добавить запись в историю об обновлении
    await prisma.equipmentHistory.create({
      data: {
        equipmentId: equipment.id,
        action: 'UPDATED',
        date: new Date(),
        notes: 'Информация об оборудовании обновлена',
      },
    });

    res.json(equipment);
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при обновлении оборудования' });
  }
});

// Назначить оборудование сотруднику
router.post('/:id/assign', validateBody(assignEquipmentSchema), async (req, res) => {
  try {
    const { employeeId } = req.body;
    
    const equipment = await prisma.equipment.update({
      where: { id: req.params.id },
      data: {
        assignedToId: employeeId,
        status: 'IN_USE',
      },
      include: {
        assignedTo: true,
      },
    });
    
    // Добавить запись в историю
      await prisma.equipmentHistory.create({
        data: {
          equipmentId: equipment.id,
          action: 'ASSIGNED',
          date: new Date(),
          notes: `Оборудование назначено ${equipment.assignedTo?.firstName} ${equipment.assignedTo?.lastName}`,
        },
      });    res.json(equipment);
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при назначении оборудования' });
  }
});

// Освободить оборудование
router.post('/:id/unassign', async (req, res) => {
  try {
    const equipment = await prisma.equipment.update({
      where: { id: req.params.id },
      data: {
        assignedToId: null,
        status: 'AVAILABLE',
      },
    });
    
    // Добавить запись в историю
    await prisma.equipmentHistory.create({
      data: {
        equipmentId: equipment.id,
        action: 'UNASSIGNED',
        date: new Date(),
        notes: 'Оборудование освобождено',
      },
    });
    
    res.json(equipment);
  } catch (error) {
    res.status(500).json({ error: 'Ошибка при освобождении оборудования' });
  }
});

// Удалить оборудование
router.delete('/:id', async (req, res) => {
  try {
    const equipment = await prisma.equipment.findUnique({ where: { id: req.params.id } });
    if (!equipment) return res.status(404).json({ error: 'Оборудование не найдено' });

    // Удаляем файл изображения, если есть
    if (equipment.imageUrl) {
      const imagePath = getEquipmentImagePath(equipment.imageUrl);
      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
      }
    }

    // Удаляем связанные записи в транзакции
    await prisma.$transaction(async (tx) => {
      // Удаляем связи с актами
      await tx.actEquipment.deleteMany({ where: { equipmentId: req.params.id } });
      
      // История удаляется автоматически через onDelete: Cascade в схеме
      // Изображения удаляются автоматически через onDelete: Cascade в схеме
      
      // Удаляем само оборудование
      await tx.equipment.delete({ where: { id: req.params.id } });
    });

    res.json({ message: 'Оборудование удалено' });
  } catch (error: any) {
    logger.error('Delete equipment error:', {
      equipmentId: req.params.id,
      error: error.message,
      code: error.code
    });
    res.status(500).json({ error: 'Ошибка при удалении оборудования' });
  }
});

// Загрузить изображения оборудования (множественная загрузка)
router.post('/:id/images', upload.array('images', 10), async (req, res) => {
  try {
    const equipment = await prisma.equipment.findUnique({ 
      where: { id: req.params.id },
      include: { images: true }
    });
    
    if (!equipment) {
      // Удаляем загруженные файлы, если оборудование не найдено
      if (req.files && Array.isArray(req.files)) {
        req.files.forEach(file => fs.unlinkSync(file.path));
      }
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }

    if (!req.files || !Array.isArray(req.files) || req.files.length === 0) {
      return res.status(400).json({ error: 'Файлы не загружены' });
    }

    // Определяем, есть ли уже основное изображение
    const hasPrimaryImage = equipment.images.some(img => img.isPrimary);

    // Создаем записи для всех загруженных изображений
    const imagePromises = req.files.map((file, index) => {
      const imageUrl = `/uploads/equipment/${file.filename}`;
      const isPrimary = !hasPrimaryImage && index === 0; // Первое изображение становится основным, если нет других

      return prisma.equipmentImage.create({
        data: {
          equipmentId: req.params.id,
          imageUrl,
          isPrimary,
        },
      });
    });

    const createdImages = await Promise.all(imagePromises);

    // Обновляем старое поле imageUrl для обратной совместимости
    if (!equipment.imageUrl && createdImages.length > 0) {
      await prisma.equipment.update({
        where: { id: req.params.id },
        data: { imageUrl: createdImages[0].imageUrl },
      });
    }

    res.json(createdImages);
  } catch (error: any) {
    logger.error('Upload images error:', {
      equipmentId: req.params.id,
      filesCount: req.files?.length || 0,
      error: error.message
    });
    res.status(500).json({ error: 'Ошибка при загрузке изображений' });
  }
});

// Установить основное изображение
router.put('/:id/images/:imageId/primary', async (req, res) => {
  try {
    const { id, imageId } = req.params;

    // Проверяем существование изображения
    const image = await prisma.equipmentImage.findUnique({
      where: { id: imageId },
    });

    if (!image || image.equipmentId !== id) {
      return res.status(404).json({ error: 'Изображение не найдено' });
    }

    // Убираем флаг isPrimary со всех изображений этого оборудования
    await prisma.equipmentImage.updateMany({
      where: { equipmentId: id },
      data: { isPrimary: false },
    });

    // Устанавливаем новое основное изображение
    const updatedImage = await prisma.equipmentImage.update({
      where: { id: imageId },
      data: { isPrimary: true },
    });

    // Обновляем старое поле imageUrl для обратной совместимости
    await prisma.equipment.update({
      where: { id },
      data: { imageUrl: updatedImage.imageUrl },
    });

    res.json(updatedImage);
  } catch (error: any) {
    logger.error('Set primary image error:', {
      equipmentId: req.params.id,
      imageId: req.params.imageId,
      error: error.message
    });
    res.status(500).json({ error: 'Ошибка при установке основного изображения' });
  }
});

// Удалить конкретное изображение
router.delete('/:id/images/:imageId', async (req, res) => {
  try {
    const { id, imageId } = req.params;

    const image = await prisma.equipmentImage.findUnique({
      where: { id: imageId },
    });

    if (!image || image.equipmentId !== id) {
      return res.status(404).json({ error: 'Изображение не найдено' });
    }

    // Удаляем файл с диска
    const imagePath = getEquipmentImagePath(image.imageUrl);
    if (fs.existsSync(imagePath)) {
      fs.unlinkSync(imagePath);
    }

    // Удаляем запись из БД
    await prisma.equipmentImage.delete({
      where: { id: imageId },
    });

    // Если удалили основное изображение, назначаем новое основное
    if (image.isPrimary) {
      const remainingImages = await prisma.equipmentImage.findMany({
        where: { equipmentId: id },
        orderBy: { createdAt: 'asc' },
        take: 1,
      });

      if (remainingImages.length > 0) {
        await prisma.equipmentImage.update({
          where: { id: remainingImages[0].id },
          data: { isPrimary: true },
        });

        await prisma.equipment.update({
          where: { id },
          data: { imageUrl: remainingImages[0].imageUrl },
        });
      } else {
        // Нет больше изображений
        await prisma.equipment.update({
          where: { id },
          data: { imageUrl: null },
        });
      }
    }

    res.json({ message: 'Изображение удалено' });
  } catch (error: any) {
    logger.error('Delete image error:', {
      equipmentId: req.params.id,
      imageId: req.params.imageId,
      error: error.message
    });
    res.status(500).json({ error: 'Ошибка при удалении изображения' });
  }
});

// Старый роут для загрузки одного изображения (обратная совместимость)
router.post('/:id/image', upload.single('image'), async (req, res) => {
  try {
    const equipment = await prisma.equipment.findUnique({ 
      where: { id: req.params.id },
      include: { images: true }
    });
    
    if (!equipment) {
      if (req.file) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'Файл не загружен' });
    }

    const imageUrl = `/uploads/equipment/${req.file.filename}`;
    const hasPrimaryImage = equipment.images.some(img => img.isPrimary);

    // Создаем новое изображение
    const newImage = await prisma.equipmentImage.create({
      data: {
        equipmentId: req.params.id,
        imageUrl,
        isPrimary: !hasPrimaryImage,
      },
    });

    // Обновляем старое поле imageUrl
    const updated = await prisma.equipment.update({
      where: { id: req.params.id },
      data: { imageUrl: hasPrimaryImage ? equipment.imageUrl : imageUrl },
    });

    res.json(updated);
  } catch (error: any) {
    logger.error('Upload image error:', {
      equipmentId: req.params.id,
      fileName: req.file?.filename,
      error: error.message
    });
    res.status(500).json({ error: 'Ошибка при загрузке изображения' });
  }
});

// Удалить изображение оборудования
router.delete('/:id/image', async (req, res) => {
  try {
    const equipment = await prisma.equipment.findUnique({ where: { id: req.params.id } });
    if (!equipment) {
      return res.status(404).json({ error: 'Оборудование не найдено' });
    }

    if (equipment.imageUrl) {
      const imagePath = getEquipmentImagePath(equipment.imageUrl);
      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
      }
    }

    const updated = await prisma.equipment.update({
      where: { id: req.params.id },
      data: { imageUrl: null },
    });

    res.json(updated);
  } catch (error: any) {
    logger.error('Delete single image error:', {
      equipmentId: req.params.id,
      error: error.message
    });
    res.status(500).json({ error: 'Ошибка при удалении изображения' });
  }
});

export default router;
