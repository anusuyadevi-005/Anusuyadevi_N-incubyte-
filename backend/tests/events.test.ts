import request from 'supertest';
import { Express } from 'express';
import { createApp } from '../src/app';
import {
  createAuthenticatedUser,
  createTestDatabase,
  initTestSchema,
  resetTestDatabase,
} from './helpers/testDb';

describe('Events API (/api/events)', () => {
  const testDb = createTestDatabase('events');
  const jwtSecret = 'test-jwt-secret';
  let app: Express;
  let adminToken: string;
  let userToken: string;

  const futureDate = (daysAhead: number) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

  const pastDate = (daysAgo: number) =>
    new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

  beforeAll(async () => {
    await initTestSchema(testDb.prisma);
    app = createApp({ prisma: testDb.prisma, jwtSecret });
  });

  beforeEach(async () => {
    await resetTestDatabase(testDb.prisma);
    const admin = await createAuthenticatedUser(testDb.prisma, {
      name: 'Admin User',
      email: 'admin@test.com',
      role: 'ADMIN',
      jwtSecret,
    });
    const regularUser = await createAuthenticatedUser(testDb.prisma, {
      name: 'Regular User',
      email: 'user@test.com',
      role: 'USER',
      jwtSecret,
    });
    adminToken = admin.token;
    userToken = regularUser.token;
  });

  afterAll(async () => {
    await testDb.cleanup();
  });

  describe('Authentication enforcement', () => {
    it('rejects unauthenticated requests to all /api/events endpoints with 401', async () => {
      expect((await request(app).get('/api/events')).status).toBe(401);
      expect((await request(app).get('/api/events/search?name=rock')).status).toBe(401);
      expect((await request(app).post('/api/events').send({})).status).toBe(401);
      expect((await request(app).put('/api/events/1').send({})).status).toBe(401);
      expect((await request(app).delete('/api/events/1')).status).toBe(401);
    });
  });

  describe('POST /api/events (Admin only)', () => {
    it('allows an admin to create an event with all required fields', async () => {
      const payload = {
        eventCode: 'CON-2026-01',
        name: 'Summer Rock Festival',
        venue: 'Madison Square Garden',
        category: 'concert',
        dateTime: futureDate(10),
        ticketPrice: 95.5,
        seatsAvailable: 200,
      };

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);

      expect(res.status).toBe(201);
      expect(res.body.event).toMatchObject({
        id: expect.any(Number),
        eventCode: 'CON-2026-01',
        name: 'Summer Rock Festival',
        venue: 'Madison Square Garden',
        category: 'concert',
        ticketPrice: 95.5,
        seatsAvailable: 200,
      });
    });

    it('forbids non-admin users from creating an event (403 Forbidden)', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'CON-2026-02',
          name: 'Blocked Event',
          venue: 'Arena',
          category: 'concert',
          dateTime: futureDate(5),
          ticketPrice: 50,
          seatsAvailable: 100,
        });

      expect(res.status).toBe(403);
    });

    it('rejects duplicate eventCode with 409 Conflict and clear error', async () => {
      const eventPayload = {
        eventCode: 'CONF-101',
        name: 'Tech Summit',
        venue: 'Convention Center',
        category: 'conference',
        dateTime: futureDate(15),
        ticketPrice: 150,
        seatsAvailable: 300,
      };

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(eventPayload);

      const dupRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...eventPayload, name: 'Different Event Same Code' });

      expect(dupRes.status).toBe(409);
      expect(dupRes.body.error).toMatch(/event code/i);
    });

    it('rejects invalid event fields with 400 Bad Request', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: '',
          name: 'Invalid Event',
          venue: 'Hall',
          category: 'theatre',
          dateTime: 'not-a-date',
          ticketPrice: -10,
          seatsAvailable: 12.5,
        });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/events', () => {
    it('returns only upcoming events sorted chronologically', async () => {
      await testDb.prisma.event.createMany({
        data: [
          {
            eventCode: 'PAST-01',
            name: 'Past Show',
            venue: 'Old Hall',
            category: 'concert',
            dateTime: new Date(pastDate(2)),
            ticketPrice: 40,
            seatsAvailable: 50,
          },
          {
            eventCode: 'FUT-02',
            name: 'Later Event',
            venue: 'Stadium',
            category: 'sports',
            dateTime: new Date(futureDate(20)),
            ticketPrice: 80,
            seatsAvailable: 100,
          },
          {
            eventCode: 'FUT-01',
            name: 'Sooner Event',
            venue: 'Theater',
            category: 'theatre',
            dateTime: new Date(futureDate(5)),
            ticketPrice: 60,
            seatsAvailable: 75,
          },
        ],
      });

      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(2);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'FUT-01',
        'FUT-02',
      ]);
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      await testDb.prisma.event.createMany({
        data: [
          {
            eventCode: 'EVT-A',
            name: 'Jazz Night Live',
            venue: 'Blue Note Club',
            category: 'concert',
            dateTime: new Date(futureDate(5)),
            ticketPrice: 45,
            seatsAvailable: 80,
          },
          {
            eventCode: 'EVT-B',
            name: 'AI Developers Conference',
            venue: 'Moscone Center',
            category: 'conference',
            dateTime: new Date(futureDate(15)),
            ticketPrice: 250,
            seatsAvailable: 500,
          },
          {
            eventCode: 'EVT-C',
            name: 'Championship Finals',
            venue: 'National Stadium',
            category: 'sports',
            dateTime: new Date(futureDate(30)),
            ticketPrice: 120,
            seatsAvailable: 1000,
          },
          {
            eventCode: 'EVT-PAST',
            name: 'Jazz Past Edition',
            venue: 'Blue Note Club',
            category: 'concert',
            dateTime: new Date(pastDate(3)),
            ticketPrice: 45,
            seatsAvailable: 10,
          },
        ],
      });
    });

    it('filters by name, venue, and category (case-insensitive)', async () => {
      const byName = await request(app)
        .get('/api/events/search?name=jazz')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byName.status).toBe(200);
      expect(byName.body.events).toHaveLength(1);
      expect(byName.body.events[0].eventCode).toBe('EVT-A');

      const byVenue = await request(app)
        .get('/api/events/search?venue=moscone')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byVenue.status).toBe(200);
      expect(byVenue.body.events).toHaveLength(1);
      expect(byVenue.body.events[0].eventCode).toBe('EVT-B');

      const byCategory = await request(app)
        .get('/api/events/search?category=SPORTS')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategory.status).toBe(200);
      expect(byCategory.body.events).toHaveLength(1);
      expect(byCategory.body.events[0].eventCode).toBe('EVT-C');
    });

    it('filters by price range and date range', async () => {
      const byPrice = await request(app)
        .get('/api/events/search?minPrice=50&maxPrice=200')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byPrice.status).toBe(200);
      expect(byPrice.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['EVT-C']);

      const startDate = futureDate(10);
      const endDate = futureDate(20);
      const byDate = await request(app)
        .get(`/api/events/search?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(byDate.status).toBe(200);
      expect(byDate.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['EVT-B']);
    });

    it('rejects invalid price or date range parameters with 400 Bad Request', async () => {
      const badPrice = await request(app)
        .get('/api/events/search?minPrice=200&maxPrice=50')
        .set('Authorization', `Bearer ${userToken}`);
      expect(badPrice.status).toBe(400);

      const badDate = await request(app)
        .get('/api/events/search?startDate=invalid-date')
        .set('Authorization', `Bearer ${userToken}`);
      expect(badDate.status).toBe(400);
    });
  });

  describe('PUT /api/events/:id & DELETE /api/events/:id (Admin only)', () => {
    it('allows admin to update an event while keeping its own code, but rejects duplicate code from another event', async () => {
      const ev1 = await testDb.prisma.event.create({
        data: {
          eventCode: 'CODE-1',
          name: 'Event One',
          venue: 'Venue 1',
          category: 'concert',
          dateTime: new Date(futureDate(7)),
          ticketPrice: 50,
          seatsAvailable: 100,
        },
      });
      await testDb.prisma.event.create({
        data: {
          eventCode: 'CODE-2',
          name: 'Event Two',
          venue: 'Venue 2',
          category: 'theatre',
          dateTime: new Date(futureDate(8)),
          ticketPrice: 70,
          seatsAvailable: 60,
        },
      });

      const forbiddenRes = await request(app)
        .put(`/api/events/${ev1.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked' });
      expect(forbiddenRes.status).toBe(403);

      const dupCodeRes = await request(app)
        .put(`/api/events/${ev1.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'CODE-2' });
      expect(dupCodeRes.status).toBe(409);

      const updateRes = await request(app)
        .put(`/api/events/${ev1.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'CODE-1', name: 'Event One Updated', ticketPrice: 65 });
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.event.name).toBe('Event One Updated');
      expect(updateRes.body.event.ticketPrice).toBe(65);
    });

    it('allows admin to delete an event and forbids non-admin users', async () => {
      const ev = await testDb.prisma.event.create({
        data: {
          eventCode: 'DEL-1',
          name: 'Delete Me',
          venue: 'Hall',
          category: 'theatre',
          dateTime: new Date(futureDate(12)),
          ticketPrice: 30,
          seatsAvailable: 40,
        },
      });

      const forbiddenRes = await request(app)
        .delete(`/api/events/${ev.id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(forbiddenRes.status).toBe(403);

      const deleteRes = await request(app)
        .delete(`/api/events/${ev.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(deleteRes.status).toBe(200);

      const missingRes = await request(app)
        .delete(`/api/events/${ev.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(missingRes.status).toBe(404);
    });
  });
});
