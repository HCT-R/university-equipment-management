/**
 * QR code endpoint tests.
 * Prisma is mocked — no real DB needed.
 */
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockEquipment = {
  id: 'eq-001',
  inventoryNumber: 'INV-2024-001',
  name: 'Ноутбук HP ProBook',
  model: 'ProBook 450 G8',
  status: 'AVAILABLE',
  type: 'LAPTOP',
  qrCode: null as string | null,
};

const prismaMock = {
  equipment: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  equipmentHistory: {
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

const token = jwt.sign(
  { id: 'user-1', email: 'admin@test.com', role: 'ADMIN' },
  process.env.JWT_SECRET!,
);

describe('GET /api/equipment/:id/qr', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns stored QR from DB when available', async () => {
    const storedQR = 'data:image/png;base64,STORED_QR_DATA';
    prismaMock.equipment.findUnique.mockResolvedValueOnce({
      ...mockEquipment,
      qrCode: storedQR,
    });

    const res = await request(app)
      .get(`/api/equipment/${mockEquipment.id}/qr`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.qrDataUrl).toBe(storedQR);
    expect(res.body.inventoryNumber).toBe(mockEquipment.inventoryNumber);
    // Should NOT call update since qrCode already exists
    expect(prismaMock.equipment.update).not.toHaveBeenCalled();
  });

  it('generates and saves QR when not stored (backfill on read)', async () => {
    prismaMock.equipment.findUnique.mockResolvedValueOnce({
      ...mockEquipment,
      qrCode: null,
    });
    prismaMock.equipment.update.mockResolvedValueOnce({});

    const res = await request(app)
      .get(`/api/equipment/${mockEquipment.id}/qr`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.qrDataUrl).toMatch(/^data:image\/png;base64,/);
    // Should save to DB
    expect(prismaMock.equipment.update).toHaveBeenCalledWith({
      where: { id: mockEquipment.id },
      data: { qrCode: expect.stringMatching(/^data:image\/png;base64,/) },
    });
  });

  it('returns 404 for non-existent equipment', async () => {
    prismaMock.equipment.findUnique.mockResolvedValueOnce(null);

    const res = await request(app)
      .get('/api/equipment/non-existent/qr')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(404);
  });

  it('returns SVG when format=svg', async () => {
    prismaMock.equipment.findUnique.mockResolvedValueOnce({
      ...mockEquipment,
      qrCode: 'data:image/png;base64,EXISTING',
    });

    const res = await request(app)
      .get(`/api/equipment/${mockEquipment.id}/qr?format=svg`)
      .set('Authorization', `Bearer ${token}`)
      .buffer(true)
      .parse((res, cb) => {
        let data = '';
        res.on('data', (chunk: Buffer) => { data += chunk.toString(); });
        res.on('end', () => cb(null, data));
      });

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/svg/);
    expect(res.body).toContain('<svg');
  });

  it('QR is deterministic for same inventoryNumber', async () => {
    prismaMock.equipment.findUnique.mockResolvedValueOnce({ ...mockEquipment, qrCode: null });
    prismaMock.equipment.update.mockResolvedValueOnce({});

    const res1 = await request(app)
      .get(`/api/equipment/${mockEquipment.id}/qr`)
      .set('Authorization', `Bearer ${token}`);

    prismaMock.equipment.findUnique.mockResolvedValueOnce({ ...mockEquipment, qrCode: null });
    prismaMock.equipment.update.mockResolvedValueOnce({});

    const res2 = await request(app)
      .get(`/api/equipment/${mockEquipment.id}/qr`)
      .set('Authorization', `Bearer ${token}`);

    expect(res1.body.qrDataUrl).toBe(res2.body.qrDataUrl);
  });

  it('different inventoryNumber produces different QR', async () => {
    prismaMock.equipment.findUnique.mockResolvedValueOnce({ ...mockEquipment, qrCode: null });
    prismaMock.equipment.update.mockResolvedValueOnce({});

    const res1 = await request(app)
      .get(`/api/equipment/${mockEquipment.id}/qr`)
      .set('Authorization', `Bearer ${token}`);

    const changed = { ...mockEquipment, inventoryNumber: 'INV-2024-002', qrCode: null };
    prismaMock.equipment.findUnique.mockResolvedValueOnce(changed);
    prismaMock.equipment.update.mockResolvedValueOnce({});

    const res2 = await request(app)
      .get(`/api/equipment/${mockEquipment.id}/qr`)
      .set('Authorization', `Bearer ${token}`);

    expect(res1.body.qrDataUrl).not.toBe(res2.body.qrDataUrl);
  });
});

describe('GET /api/equipment/by-inventory/:inventoryNumber', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns equipment by inventory number', async () => {
    prismaMock.equipment.findUnique.mockResolvedValueOnce(mockEquipment);

    const res = await request(app)
      .get(`/api/equipment/by-inventory/${mockEquipment.inventoryNumber}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('inventoryNumber', mockEquipment.inventoryNumber);
  });

  it('returns 404 for unknown inventory number', async () => {
    prismaMock.equipment.findUnique.mockResolvedValueOnce(null);

    const res = await request(app)
      .get('/api/equipment/by-inventory/UNKNOWN-123')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(404);
  });
});

describe('POST /api/equipment (QR generation on create)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('stores QR code when creating equipment', async () => {
    const createdEquipment = {
      ...mockEquipment,
      id: 'eq-new',
      qrCode: 'data:image/png;base64,GENERATED',
    };
    prismaMock.equipment.create.mockResolvedValueOnce(createdEquipment);
    prismaMock.equipmentHistory.create.mockResolvedValueOnce({});

    const res = await request(app)
      .post('/api/equipment')
      .set('Authorization', `Bearer ${token}`)
      .send({
        inventoryNumber: 'INV-2024-001',
        name: 'Ноутбук HP ProBook',
        type: 'LAPTOP',
      });

    expect(res.status).toBe(201);
    // Verify create was called with qrCode field
    expect(prismaMock.equipment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        qrCode: expect.stringMatching(/^data:image\/png;base64,/),
        inventoryNumber: 'INV-2024-001',
      }),
    });
  });
});
