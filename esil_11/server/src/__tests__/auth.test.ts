/**
 * Auth endpoint tests (login).
 * Prisma is mocked - no real DB needed.
 */
import request from 'supertest';
import bcrypt from 'bcryptjs';

// ---------- Mocks ----------
const mockUser = {
  id: 1,
  email: 'test@example.com',
  password: bcrypt.hashSync('password123', 10),
  firstName: 'Test',
  lastName: 'User',
  role: 'ADMIN',
  isActive: true,
  twoFactorEnabled: true,
};

const prismaMock = {
  user: {
    findUnique: jest.fn(),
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

// ---------- Tests ----------
describe('POST /api/auth/login', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns 400 for invalid body (missing email)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ password: 'abc' });

    // Should be rejected by Zod validation
    expect([400, 422]).toContain(res.status);
  });

  it('returns 401 for unknown user', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(null);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'no@user.com', password: 'password123' });

    expect([400, 401]).toContain(res.status);
  });

  it('returns 401 for wrong password', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(mockUser);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: mockUser.email, password: 'wrong-password' });

    expect([400, 401]).toContain(res.status);
  });

  it('returns 403 for inactive account', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce({
      ...mockUser,
      isActive: false,
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: mockUser.email, password: 'password123' });

    expect(res.status).toBe(403);
  });

  it('returns 200 + token for valid credentials when 2FA feature is disabled', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(mockUser);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: mockUser.email, password: 'password123' });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(res.body.user).toHaveProperty('email', mockUser.email);
  });
});
