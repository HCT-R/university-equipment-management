import request from 'supertest';
import jwt from 'jsonwebtoken';

const prismaMock = {
  user: {
    findUnique: jest.fn(),
  },
  equipment: {
    create: jest.fn(),
  },
  equipmentHistory: {
    create: jest.fn(),
  },
  employee: {
    create: jest.fn(),
  },
  $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
  $disconnect: jest.fn().mockResolvedValue(undefined),
};

jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn(() => prismaMock),
}));

jest.mock('../utils/sentry', () => ({
  initSentry: jest.fn(),
  setupSentryErrorHandler: jest.fn(),
  Sentry: {},
}));

process.env.JWT_SECRET = 'test-secret-for-jest-at-least-32-characters';
process.env.NODE_ENV = 'test';

import { app } from '../index';

const managerToken = jwt.sign(
  { userId: 'manager-1', role: 'MANAGER' },
  process.env.JWT_SECRET!,
);

const permissions = {
  allowedActTypes: null,
  allowedDepartments: null,
  canAddEquipment: false,
  canAddEmployee: false,
  canEditActs: false,
  canDeleteActs: false,
  canExportActs: false,
};

describe('creation permissions', () => {
  beforeEach(() => jest.clearAllMocks());

  it('blocks equipment creation for a manager without canAddEquipment', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(permissions);

    const res = await request(app)
      .post('/api/equipment')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        inventoryNumber: 'INV-PERM-001',
        name: 'Laptop',
        type: 'LAPTOP',
      });

    expect(res.status).toBe(403);
    expect(prismaMock.equipment.create).not.toHaveBeenCalled();
  });

  it('allows equipment creation for a manager with canAddEquipment', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce({
      ...permissions,
      canAddEquipment: true,
    });
    prismaMock.equipment.create.mockResolvedValueOnce({
      id: 'eq-new',
      inventoryNumber: 'INV-PERM-001',
      name: 'Laptop',
      type: 'LAPTOP',
      status: 'AVAILABLE',
    });
    prismaMock.equipmentHistory.create.mockResolvedValueOnce({});

    const res = await request(app)
      .post('/api/equipment')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        inventoryNumber: 'INV-PERM-001',
        name: 'Laptop',
        type: 'LAPTOP',
      });

    expect(res.status).toBe(201);
    expect(prismaMock.equipment.create).toHaveBeenCalled();
  });

  it('blocks employee creation for a manager without canAddEmployee', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(permissions);

    const res = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        firstName: 'Test',
        lastName: 'User',
        position: 'Engineer',
        department: 'IT',
      });

    expect(res.status).toBe(403);
    expect(prismaMock.employee.create).not.toHaveBeenCalled();
  });

  it('allows employee creation for a manager with canAddEmployee', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce({
      ...permissions,
      canAddEmployee: true,
    });
    prismaMock.employee.create.mockResolvedValueOnce({
      id: 'emp-new',
      firstName: 'Test',
      lastName: 'User',
      position: 'Engineer',
      department: 'IT',
    });

    const res = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        firstName: 'Test',
        lastName: 'User',
        position: 'Engineer',
        department: 'IT',
      });

    expect(res.status).toBe(201);
    expect(prismaMock.employee.create).toHaveBeenCalled();
  });
});
