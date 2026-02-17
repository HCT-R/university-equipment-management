import { z } from 'zod';

// ==================== Auth Schemas ====================

export const loginSchema = z.object({
  username: z.string()
    .min(3, 'Имя пользователя должно содержать минимум 3 символа')
    .max(50, 'Имя пользователя слишком длинное'),
  password: z.string()
    .min(6, 'Пароль должен содержать минимум 6 символов')
    .max(100, 'Пароль слишком длинный'),
});

export const registerSchema = z.object({
  username: z.string()
    .min(3, 'Имя пользователя должно содержать минимум 3 символа')
    .max(50, 'Имя пользователя слишком длинное'),
  password: z.string()
    .min(6, 'Пароль должен содержать минимум 6 символов')
    .max(100, 'Пароль слишком длинный'),
  email: z.string().email('Некорректный email').optional(),
  role: z.enum(['ADMIN', 'USER']).default('USER'),
});

// ==================== Employee Schemas ====================

export const createEmployeeSchema = z.object({
  firstName: z.string()
    .min(1, 'Имя обязательно')
    .max(100, 'Имя слишком длинное'),
  lastName: z.string()
    .min(1, 'Фамилия обязательна')
    .max(100, 'Фамилия слишком длинная'),
  middleName: z.string().max(100, 'Отчество слишком длинное').optional().nullable(),
  position: z.string()
    .min(1, 'Должность обязательна')
    .max(200, 'Должность слишком длинная'),
  department: z.string()
    .min(1, 'Подразделение обязательно')
    .max(200, 'Название подразделения слишком длинное'),
  email: z.preprocess(
    (val) => val === '' || val === null || val === undefined ? undefined : val,
    z.string().email('Некорректный email').optional()
  ),
  phone: z.string()
    .max(20, 'Номер телефона слишком длинный')
    .regex(/^[\d+\-() ]*$/, 'Некорректный формат телефона')
    .optional()
    .nullable(),
  iin: z.string()
    .length(12, 'ИИН должен содержать 12 цифр')
    .regex(/^\d{12}$/, 'ИИН должен состоять только из цифр')
    .optional()
    .nullable(),
});

export const updateEmployeeSchema = createEmployeeSchema.partial();

// ==================== Equipment Schemas ====================

export const equipmentTypeEnum = z.enum([
  'LAPTOP', 'DESKTOP', 'MONITOR', 'PRINTER', 'SCANNER',
  'PROJECTOR', 'SERVER', 'ROUTER', 'SWITCH', 'UPS', 'OTHER'
]);

export const equipmentStatusEnum = z.enum([
  'AVAILABLE', 'IN_USE', 'IN_REPAIR', 'RETIRED', 'LOST'
]);

export const createEquipmentSchema = z.object({
  inventoryNumber: z.string()
    .min(1, 'Инвентарный номер обязателен')
    .max(50, 'Инвентарный номер слишком длинный'),
  name: z.string()
    .min(1, 'Название обязательно')
    .max(200, 'Название слишком длинное'),
  type: equipmentTypeEnum,
  category: z.string().max(100, 'Категория слишком длинная').optional().nullable(),
  model: z.string().max(200, 'Модель слишком длинная').optional().nullable(),
  serialNumber: z.string().max(100, 'Серийный номер слишком длинный').optional().nullable(),
  manufacturer: z.string().max(200, 'Производитель слишком длинный').optional().nullable(),
  purchaseDate: z.string().datetime().optional().nullable(),
  price: z.number().positive('Цена должна быть положительной').optional().nullable(),
  status: equipmentStatusEnum.default('AVAILABLE'),
  description: z.string().max(2000, 'Описание слишком длинное').optional().nullable(),
  employeeId: z.string().uuid('Некорректный ID сотрудника').optional().nullable(),
});

export const updateEquipmentSchema = createEquipmentSchema.partial();

export const assignEquipmentSchema = z.object({
  employeeId: z.string().uuid('Некорректный ID сотрудника').nullable(),
  location: z.string().max(200, 'Локация слишком длинная').optional(),
  notes: z.string().max(1000, 'Примечание слишком длинное').optional(),
});

// ==================== Act Schemas ====================

export const createActSchema = z.object({
  actNumber: z.string()
    .min(1, 'Номер акта обязателен')
    .max(50, 'Номер акта слишком длинный'),
  actDate: z.string().datetime().optional(),
  actType: z.enum(['TRANSFER', 'RETURN', 'WRITE_OFF', 'INVENTORY']),
  fromEmployeeId: z.string().uuid('Некорректный ID сотрудника').optional().nullable(),
  toEmployeeId: z.string().uuid('Некорректный ID сотрудника').optional().nullable(),
  equipmentIds: z.array(z.string().uuid('Некорректный ID оборудования')).min(1, 'Выберите оборудование'),
  notes: z.string().max(2000, 'Примечание слишком длинное').optional().nullable(),
  transferBy: z.string().max(200, 'ФИО передающего слишком длинное').optional().nullable(),
  transferFrom: z.string().max(200, 'Место передачи слишком длинное').optional().nullable(),
});

export const updateActSchema = createActSchema.partial();

// ==================== AI Assistant Schema ====================

export const aiQuerySchema = z.object({
  query: z.string()
    .min(1, 'Запрос не может быть пустым')
    .max(1000, 'Запрос слишком длинный'),
});

// ==================== Common Schemas ====================

export const idParamSchema = z.object({
  id: z.string().uuid('Некорректный ID'),
});

export const paginationSchema = z.object({
  page: z.string().regex(/^\d+$/).transform(Number).optional(),
  limit: z.string().regex(/^\d+$/).transform(Number).optional(),
  search: z.string().max(200).optional(),
  sortBy: z.string().max(50).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

// Type exports
export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
export type CreateEquipmentInput = z.infer<typeof createEquipmentSchema>;
export type UpdateEquipmentInput = z.infer<typeof updateEquipmentSchema>;
export type AssignEquipmentInput = z.infer<typeof assignEquipmentSchema>;
export type CreateActInput = z.infer<typeof createActSchema>;
export type UpdateActInput = z.infer<typeof updateActSchema>;
export type AIQueryInput = z.infer<typeof aiQuerySchema>;
