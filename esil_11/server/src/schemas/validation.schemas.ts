import { z } from 'zod';
import { safeString, SAFE_STRING_MESSAGE } from '../utils/sanitize';

// ==================== Helpers ====================

/** String that rejects SQL/XSS/command injection patterns */
const safe = (schema: z.ZodString) =>
  schema.refine(safeString, { message: SAFE_STRING_MESSAGE });

/** Optional safe string (allows undefined/null, validates when present) */
const safeOptional = (schema: z.ZodString) =>
  schema.refine(safeString, { message: SAFE_STRING_MESSAGE }).optional().nullable();

// ==================== Auth Schemas ====================

export const loginSchema = z.object({
  username: safe(z.string()
    .min(3, 'Имя пользователя должно содержать минимум 3 символа')
    .max(50, 'Имя пользователя слишком длинное')),
  password: z.string()
    .min(6, 'Пароль должен содержать минимум 6 символов')
    .max(100, 'Пароль слишком длинный'),
});

export const registerSchema = z.object({
  username: safe(z.string()
    .min(3, 'Имя пользователя должно содержать минимум 3 символа')
    .max(50, 'Имя пользователя слишком длинное')),
  password: z.string()
    .min(6, 'Пароль должен содержать минимум 6 символов')
    .max(100, 'Пароль слишком длинный'),
  email: z.string().email('Некорректный email').optional(),
  role: z.enum(['ADMIN', 'USER']).default('USER'),
});

// ==================== Employee Schemas ====================

export const createEmployeeSchema = z.object({
  firstName: safe(z.string()
    .min(1, 'Имя обязательно')
    .max(100, 'Имя слишком длинное')),
  lastName: safe(z.string()
    .min(1, 'Фамилия обязательна')
    .max(100, 'Фамилия слишком длинная')),
  middleName: z.string().max(100, 'Отчество слишком длинное')
    .refine(v => safeString(v), { message: SAFE_STRING_MESSAGE })
    .optional().nullable(),
  position: safe(z.string()
    .min(1, 'Должность обязательна')
    .max(200, 'Должность слишком длинная')),
  department: safe(z.string()
    .min(1, 'Подразделение обязательно')
    .max(200, 'Название подразделения слишком длинное')),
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
  inventoryNumber: safe(z.string()
    .min(1, 'Инвентарный номер обязателен')
    .max(50, 'Инвентарный номер слишком длинный'))
    .transform(val => val.trim()),
  name: safe(z.string()
    .min(1, 'Название обязательно')
    .max(200, 'Название слишком длинное')),
  type: equipmentTypeEnum,
  category: safeOptional(z.string().max(100, 'Категория слишком длинная')),
  model: safeOptional(z.string().max(200, 'Модель слишком длинная')),
  serialNumber: safeOptional(z.string().max(100, 'Серийный номер слишком длинный')),
  manufacturer: safeOptional(z.string().max(200, 'Производитель слишком длинный')),
  purchaseDate: z.string().datetime().optional().nullable(),
  price: z.number().positive('Цена должна быть положительной').optional().nullable(),
  status: equipmentStatusEnum.default('AVAILABLE'),
  description: safeOptional(z.string().max(2000, 'Описание слишком длинное')),
  employeeId: z.string().uuid('Некорректный ID сотрудника').optional().nullable(),
});

export const updateEquipmentSchema = createEquipmentSchema.partial();

export const assignEquipmentSchema = z.object({
  employeeId: z.string().uuid('Некорректный ID сотрудника').nullable(),
  location: safeOptional(z.string().max(200, 'Локация слишком длинная')),
  notes: safeOptional(z.string().max(1000, 'Примечание слишком длинное')),
});

// ==================== Act Schemas ====================

export const createActSchema = z.object({
  actNumber: safe(z.string()
    .min(1, 'Номер акта обязателен')
    .max(50, 'Номер акта слишком длинный')),
  actDate: z.string().datetime().optional(),
  actType: z.enum(['TRANSFER', 'RETURN', 'WRITE_OFF', 'INVENTORY']),
  fromEmployeeId: z.string().uuid('Некорректный ID сотрудника').optional().nullable(),
  toEmployeeId: z.string().uuid('Некорректный ID сотрудника').optional().nullable(),
  equipmentIds: z.array(z.string().uuid('Некорректный ID оборудования')).min(1, 'Выберите оборудование'),
  notes: safeOptional(z.string().max(2000, 'Примечание слишком длинное')),
  transferBy: safeOptional(z.string().max(200, 'ФИО передающего слишком длинное')),
  transferFrom: safeOptional(z.string().max(200, 'Место передачи слишком длинное')),
});

export const updateActSchema = createActSchema.partial();

// ==================== AI Assistant Schema ====================

export const aiQuerySchema = z.object({
  query: safe(z.string()
    .min(1, 'Запрос не может быть пустым')
    .max(1000, 'Запрос слишком длинный')),
});

// ==================== Common Schemas ====================

export const idParamSchema = z.object({
  id: z.string().uuid('Некорректный ID'),
});

export const paginationSchema = z.object({
  page: z.string().regex(/^\d+$/).transform(Number).optional(),
  limit: z.string().regex(/^\d+$/).transform(Number).optional(),
  search: z.string().max(200)
    .refine(safeString, { message: SAFE_STRING_MESSAGE })
    .optional(),
  sortBy: z.string().max(50)
    .refine(safeString, { message: SAFE_STRING_MESSAGE })
    .optional(),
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
