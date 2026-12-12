import request from 'supertest';
import { Express } from 'express';
import { createApp } from '../src/app';
import { createTestDatabase, initTestSchema, resetTestDatabase } from './helpers/testDb';

describe('Auth API (/api/auth)', () => {
  const testDb = createTestDatabase('auth');
  let app: Express;

  beforeAll(async () => {
    await initTestSchema(testDb.prisma);
    app = createApp({ prisma: testDb.prisma, jwtSecret: 'test-jwt-secret' });
  });

  beforeEach(async () => {
    await resetTestDatabase(testDb.prisma);
  });

  afterAll(async () => {
    await testDb.cleanup();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new user and returns a JWT token without exposing passwordHash', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Alice Johnson',
          email: 'alice@example.com',
          password: 'Password123!',
        });

      expect(res.status).toBe(201);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({
        id: expect.any(Number),
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'USER',
      });
      expect(res.body.user.passwordHash).toBeUndefined();
      expect(res.body.user.password).toBeUndefined();

      const dbUser = await testDb.prisma.user.findUnique({ where: { email: 'alice@example.com' } });
      expect(dbUser).not.toBeNull();
      expect(dbUser!.passwordHash).not.toBe('Password123!');
    });

    it('normalizes email casing and ignores client-supplied ADMIN role on registration', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Bob',
          email: 'BOB@Example.COM',
          password: 'Password123!',
          role: 'ADMIN',
        });

      expect(res.status).toBe(201);
      expect(res.body.user.email).toBe('bob@example.com');
      expect(res.body.user.role).toBe('USER');
    });

    it('rejects duplicate email registration with 409 Conflict', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'Password123!',
      });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice Two',
        email: 'alice@example.com',
        password: 'Password123!',
      });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/already exists|registered/i);
    });

    it('rejects invalid input (missing name, bad email, short password) with 400 Bad Request', async () => {
      const res1 = await request(app).post('/api/auth/register').send({
        name: '',
        email: 'alice@example.com',
        password: 'Password123!',
      });
      expect(res1.status).toBe(400);

      const res2 = await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'not-an-email',
        password: 'Password123!',
      });
      expect(res2.status).toBe(400);

      const res3 = await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: '123',
      });
      expect(res3.status).toBe(400);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        password: 'Password123!',
      });
    });

    it('logs in an existing user with valid credentials and returns a JWT token', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'alice@example.com',
        password: 'Password123!',
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'USER',
      });
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it('rejects wrong password with 401 Unauthorized', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'alice@example.com',
        password: 'WrongPassword!',
      });

      expect(res.status).toBe(401);
      expect(res.body.error).toMatch(/invalid/i);
    });

    it('rejects non-existent user with 401 Unauthorized', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'unknown@example.com',
        password: 'Password123!',
      });

      expect(res.status).toBe(401);
    });

    it('rejects missing email or password with 400 Bad Request', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'alice@example.com',
      });

      expect(res.status).toBe(400);
    });
  });

  describe('JWT Authentication Middleware & GET /api/auth/me', () => {
    it('returns 401 when Authorization header is missing or invalid', async () => {
      const res1 = await request(app).get('/api/auth/me');
      expect(res1.status).toBe(401);

      const res2 = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(res2.status).toBe(401);
    });

    it('returns the authenticated user profile for a valid JWT token', async () => {
      const registerRes = await request(app).post('/api/auth/register').send({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        password: 'Password123!',
      });

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${registerRes.body.token}`);

      expect(res.status).toBe(200);
      expect(res.body.user).toMatchObject({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'USER',
      });
    });
  });
});
