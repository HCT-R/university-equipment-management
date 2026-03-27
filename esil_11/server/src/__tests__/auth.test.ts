/**
 * Auth endpoint tests (login / register).
 * Prisma is mocked — no real DB needed.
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

  it('returns 200 + token for valid credentials', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(mockUser);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: mockUser.email, password: 'password123' });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(res.body.user).toHaveProperty('email', mockUser.email);
  });
});

describe('POST /api/auth/register', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns 400 when user already exists', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(mockUser);

    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: mockUser.email, password: 'newpassword123' });

    expect(res.status).toBe(400);
  });

  it('returns 201 for new user registration', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(null);
    prismaMock.user.create.mockResolvedValueOnce({
      id: 2,
      email: 'new@user.com',
      firstName: null,
      lastName: null,
      role: 'USER',
    });

    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'new@user.com', password: 'newpassword123' });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('token');
  });
});
