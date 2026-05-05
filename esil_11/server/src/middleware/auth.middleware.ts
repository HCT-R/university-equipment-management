import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../index';

export interface AuthRequest extends Request {
  userId?: string;
  userRole?: string;
  userPermissions?: {
    allowedActTypes: string[];
    allowedDepartments: string[];
    canAddEquipment: boolean;
    canAddEmployee: boolean;
    canEditActs: boolean;
    canDeleteActs: boolean;
    canExportActs: boolean;
  };
}

export const authMiddleware = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];

    if (!token) {
      return res.status(401).json({ error: 'Токен не предоставлен' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;
    req.userId = decoded.userId;
    req.userRole = decoded.role;

    next();
  } catch (error) {
    return res.status(401).json({ error: 'Недействительный токен' });
  }
};

// Allows ADMIN and MANAGER
export const adminMiddleware = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (req.userRole !== 'ADMIN' && req.userRole !== 'MANAGER') {
    return res.status(403).json({ error: 'Доступ запрещен' });
  }
  next();
};

// Only ADMIN
export const adminOnlyMiddleware = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (req.userRole !== 'ADMIN') {
    return res.status(403).json({ error: 'Доступ запрещен. Требуется роль администратора' });
  }
  next();
};

// Load user permissions from DB and attach to request
export const loadPermissions = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (req.userRole === 'ADMIN') {
      req.userPermissions = {
        allowedActTypes: ['TRANSFER', 'RETURN', 'WRITE_OFF', 'REPAIR'],
        allowedDepartments: [],
        canAddEquipment: true,
        canAddEmployee: true,
        canEditActs: true,
        canDeleteActs: true,
        canExportActs: true,
      };
      return next();
    }

    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: {
        allowedActTypes: true,
        allowedDepartments: true,
        canAddEquipment: true,
        canAddEmployee: true,
        canEditActs: true,
        canDeleteActs: true,
        canExportActs: true,
      },
    });

    if (!user) {
      return res.status(401).json({ error: 'Пользователь не найден' });
    }

    req.userPermissions = {
      allowedActTypes: user.allowedActTypes ? JSON.parse(user.allowedActTypes) : [],
      allowedDepartments: user.allowedDepartments ? JSON.parse(user.allowedDepartments) : [],
      canAddEquipment: user.canAddEquipment,
      canAddEmployee: user.canAddEmployee,
      canEditActs: user.canEditActs,
      canDeleteActs: user.canDeleteActs,
      canExportActs: user.canExportActs,
    };

    next();
  } catch (error) {
    return res.status(500).json({ error: 'Ошибка загрузки прав доступа' });
  }
};

export const requirePermission = (
  permission: keyof NonNullable<AuthRequest['userPermissions']>,
  errorMessage: string,
) => (req: AuthRequest, res: Response, next: NextFunction) => {
  if (req.userRole === 'ADMIN') {
    return next();
  }

  if (!req.userPermissions?.[permission]) {
    return res.status(403).json({ error: errorMessage });
  }

  next();
};
