import request from 'supertest';
import { Express } from 'express';
import { createApp } from '../src/app';
import { seedInitialData } from '../src/seed';
import {
  createAuthenticatedUser,
  createTestDatabase,
  initTestSchema,
  resetTestDatabase,
} from './helpers/testDb';

describe('System Health, Seed & Parameter Edge Cases', () => {
  const testDb = createTestDatabase('system');
  const jwtSecret = 'test-jwt-secret';
  let app: Express;
  let adminToken: string;
  let userToken: string;

  beforeAll(async () => {
    await initTestSchema(testDb.prisma);
    app = createApp({ prisma: testDb.prisma, jwtSecret });
  });

  beforeEach(async () => {
    await resetTestDatabase(testDb.prisma);
    const admin = await createAuthenticatedUser(testDb.prisma, {
      email: 'admin@edge.com',
      role: 'ADMIN',
      jwtSecret,
    });
    const user = await createAuthenticatedUser(testDb.prisma, {
      email: 'user@edge.com',
      role: 'USER',
      jwtSecret,
    });
    adminToken = admin.token;
    userToken = user.token;
  });

  afterAll(async () => {
    await testDb.cleanup();
  });

  it('responds ok on GET /api/health and 404 on unknown routes', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body).toEqual({ status: 'ok' });

    const missing = await request(app).get('/api/does-not-exist');
    expect(missing.status).toBe(404);
  });

  it('seeds initial admin, demo user, and sample events idempotently', async () => {
    await resetTestDatabase(testDb.prisma);
    await seedInitialData(testDb.prisma);
    const firstEventCount = await testDb.prisma.event.count();
    const firstUserCount = await testDb.prisma.user.count();
    expect(firstEventCount).toBe(5);
    expect(firstUserCount).toBe(2);

    // Calling seed a second time must not duplicate records
    await seedInitialData(testDb.prisma);
    expect(await testDb.prisma.event.count()).toBe(5);
    expect(await testDb.prisma.user.count()).toBe(2);
  });

  it('rejects malformed :id parameters and missing resources with clear 400/404 responses', async () => {
    const badIdPut = await request(app)
      .put('/api/events/abc')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Test' });
    expect(badIdPut.status).toBe(400);

    const notFoundBook = await request(app)
      .post('/api/events/99999/book')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(notFoundBook.status).toBe(404);

    const notFoundSeats = await request(app)
      .post('/api/events/99999/add-seats')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 10 });
    expect(notFoundSeats.status).toBe(404);

    const notFoundCancel = await request(app)
      .post('/api/bookings/99999/cancel')
      .set('Authorization', `Bearer ${userToken}`);
    expect(notFoundCancel.status).toBe(404);
  });
});
