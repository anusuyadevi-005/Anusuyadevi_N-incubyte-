import request from 'supertest';
import { Express } from 'express';
import { createApp } from '../src/app';
import {
  createAuthenticatedUser,
  createTestDatabase,
  initTestSchema,
  resetTestDatabase,
} from './helpers/testDb';

describe('Concurrency & Race-Condition Safety', () => {
  const testDb = createTestDatabase('concurrency');
  const jwtSecret = 'test-jwt-secret';
  let app: Express;

  const futureDate = (daysAhead: number) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);

  beforeAll(async () => {
    await initTestSchema(testDb.prisma);
    app = createApp({ prisma: testDb.prisma, jwtSecret });
  });

  beforeEach(async () => {
    await resetTestDatabase(testDb.prisma);
  });

  afterAll(async () => {
    await testDb.cleanup();
  });

  it('prevents overbooking when 10 users simultaneously book the last 4 seats', async () => {
    const event = await testDb.prisma.event.create({
      data: {
        eventCode: 'RACE-01',
        name: 'Limited VIP Session',
        venue: 'Intimate Studio',
        category: 'concert',
        dateTime: futureDate(5),
        ticketPrice: 100,
        seatsAvailable: 4,
      },
    });

    const userTokens = await Promise.all(
      Array.from({ length: 10 }, (_, idx) =>
        createAuthenticatedUser(testDb.prisma, {
          name: `Concurrent User ${idx + 1}`,
          email: `concurrent${idx + 1}@test.com`,
          role: 'USER',
          jwtSecret,
        }).then((res) => res.token)
      )
    );

    const responses = await Promise.all(
      userTokens.map((token) =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send({ tickets: 1 })
      )
    );

    const successes = responses.filter((r) => r.status === 201);
    const rejections = responses.filter((r) => r.status === 400);
    const serverErrors = responses.filter((r) => r.status >= 500);

    expect(serverErrors).toHaveLength(0);
    expect(successes).toHaveLength(4);
    expect(rejections).toHaveLength(6);

    const updatedEvent = await testDb.prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.seatsAvailable).toBe(0);

    const confirmedBookings = await testDb.prisma.booking.count({
      where: { eventId: event.id, status: 'confirmed' },
    });
    expect(confirmedBookings).toBe(4);
  });

  it('prevents partial overbooking when 5 concurrent users each request 2 seats out of 3 available', async () => {
    const event = await testDb.prisma.event.create({
      data: {
        eventCode: 'RACE-02',
        name: 'Double Seat Race',
        venue: 'Main Room',
        category: 'theatre',
        dateTime: futureDate(6),
        ticketPrice: 50,
        seatsAvailable: 3,
      },
    });

    const userTokens = await Promise.all(
      Array.from({ length: 5 }, (_, idx) =>
        createAuthenticatedUser(testDb.prisma, {
          name: `Pair User ${idx + 1}`,
          email: `pair${idx + 1}@test.com`,
          role: 'USER',
          jwtSecret,
        }).then((res) => res.token)
      )
    );

    const responses = await Promise.all(
      userTokens.map((token) =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send({ tickets: 2 })
      )
    );

    expect(responses.filter((r) => r.status === 201)).toHaveLength(1);
    expect(responses.filter((r) => r.status === 400)).toHaveLength(4);

    const updatedEvent = await testDb.prisma.event.findUnique({ where: { id: event.id } });
    expect(updatedEvent?.seatsAvailable).toBe(1);
  });
});
