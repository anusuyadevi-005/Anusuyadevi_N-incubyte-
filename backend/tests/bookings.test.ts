import request from 'supertest';
import { Express } from 'express';
import { createApp } from '../src/app';
import {
  createAuthenticatedUser,
  createTestDatabase,
  initTestSchema,
  resetTestDatabase,
} from './helpers/testDb';

describe('Bookings & Seats API (/api/events/:id/book, /add-seats, /api/bookings)', () => {
  const testDb = createTestDatabase('bookings');
  const jwtSecret = 'test-jwt-secret';
  let app: Express;
  let adminToken: string;
  let userOneToken: string;
  let userOneId: number;
  let userTwoToken: string;

  const futureDate = (daysAhead: number) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);

  const pastDate = (daysAgo: number) =>
    new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);

  beforeAll(async () => {
    await initTestSchema(testDb.prisma);
    app = createApp({ prisma: testDb.prisma, jwtSecret });
  });

  beforeEach(async () => {
    await resetTestDatabase(testDb.prisma);
    const admin = await createAuthenticatedUser(testDb.prisma, {
      name: 'Admin',
      email: 'admin@test.com',
      role: 'ADMIN',
      jwtSecret,
    });
    const userOne = await createAuthenticatedUser(testDb.prisma, {
      name: 'User One',
      email: 'user1@test.com',
      role: 'USER',
      jwtSecret,
    });
    const userTwo = await createAuthenticatedUser(testDb.prisma, {
      name: 'User Two',
      email: 'user2@test.com',
      role: 'USER',
      jwtSecret,
    });
    adminToken = admin.token;
    userOneToken = userOne.token;
    userOneId = userOne.user.id;
    userTwoToken = userTwo.token;
  });

  afterAll(async () => {
    await testDb.cleanup();
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, calculates total price at booking time, stores confirmed booking, and decrements seatsAvailable', async () => {
      const event = await testDb.prisma.event.create({
        data: {
          eventCode: 'BOOK-01',
          name: 'Symphony Gala',
          venue: 'Royal Hall',
          category: 'concert',
          dateTime: futureDate(10),
          ticketPrice: 75.5,
          seatsAvailable: 10,
        },
      });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body.booking).toMatchObject({
        id: expect.any(Number),
        userId: userOneId,
        eventId: event.id,
        tickets: 3,
        totalPrice: 226.5,
        status: 'confirmed',
      });
      expect(res.body.booking.bookedAt).toBeDefined();

      const updatedEvent = await testDb.prisma.event.findUnique({ where: { id: event.id } });
      expect(updatedEvent?.seatsAvailable).toBe(7);

      // Updating ticket price later must not alter historical booking totalPrice
      await testDb.prisma.event.update({
        where: { id: event.id },
        data: { ticketPrice: 120 },
      });
      const storedBooking = await testDb.prisma.booking.findUnique({
        where: { id: res.body.booking.id },
      });
      expect(storedBooking?.totalPrice).toBe(226.5);
    });

    it('rejects invalid ticket counts (0, negative, decimal, non-number) without changing seatsAvailable', async () => {
      const event = await testDb.prisma.event.create({
        data: {
          eventCode: 'BOOK-02',
          name: 'Tech Conf',
          venue: 'Expo Center',
          category: 'conference',
          dateTime: futureDate(8),
          ticketPrice: 100,
          seatsAvailable: 15,
        },
      });

      for (const badPayload of [{ tickets: 0 }, { tickets: -2 }, { tickets: 1.5 }, { tickets: '2' }, {}]) {
        const res = await request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${userOneToken}`)
          .send(badPayload);
        expect(res.status).toBe(400);
      }

      const unchangedEvent = await testDb.prisma.event.findUnique({ where: { id: event.id } });
      expect(unchangedEvent?.seatsAvailable).toBe(15);
    });

    it('rejects booking more tickets than seats available without changing seatsAvailable', async () => {
      const event = await testDb.prisma.event.create({
        data: {
          eventCode: 'BOOK-03',
          name: 'Small Indie Gig',
          venue: 'Basement Club',
          category: 'concert',
          dateTime: futureDate(4),
          ticketPrice: 30,
          seatsAvailable: 2,
        },
      });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/seat/i);

      const unchanged = await testDb.prisma.event.findUnique({ where: { id: event.id } });
      expect(unchanged?.seatsAvailable).toBe(2);
    });

    it('rejects booking for an event whose date and time have already passed', async () => {
      const pastEvent = await testDb.prisma.event.create({
        data: {
          eventCode: 'PAST-BOOK',
          name: 'Yesterday Show',
          venue: 'Arena',
          category: 'sports',
          dateTime: pastDate(1),
          ticketPrice: 50,
          seatsAvailable: 20,
        },
      });

      const res = await request(app)
        .post(`/api/events/${pastEvent.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/past|started|passed/i);

      const unchanged = await testDb.prisma.event.findUnique({ where: { id: pastEvent.id } });
      expect(unchanged?.seatsAvailable).toBe(20);
    });
  });

  describe('POST /api/events/:id/add-seats (Admin only)', () => {
    it('allows admin to add seats and forbids non-admin users', async () => {
      const event = await testDb.prisma.event.create({
        data: {
          eventCode: 'SEAT-01',
          name: 'Expandable Show',
          venue: 'Grand Hall',
          category: 'theatre',
          dateTime: futureDate(12),
          ticketPrice: 40,
          seatsAvailable: 10,
        },
      });

      const forbiddenRes = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ seats: 50 });
      expect(forbiddenRes.status).toBe(403);

      const badRes = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 0 });
      expect(badRes.status).toBe(400);

      const okRes = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });
      expect(okRes.status).toBe(200);
      expect(okRes.body.event.seatsAvailable).toBe(60);
    });
  });

  describe('GET /api/bookings/me & POST /api/bookings/:id/cancel', () => {
    it('returns only the logged-in user bookings with event details', async () => {
      const event = await testDb.prisma.event.create({
        data: {
          eventCode: 'MY-BOOK-01',
          name: 'Comedy Special',
          venue: 'Laugh Factory',
          category: 'theatre',
          dateTime: futureDate(6),
          ticketPrice: 35,
          seatsAvailable: 25,
        },
      });

      await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 2 });

      await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userTwoToken}`)
        .send({ tickets: 4 });

      const res = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(res.status).toBe(200);
      expect(res.body.bookings).toHaveLength(1);
      expect(res.body.bookings[0]).toMatchObject({
        tickets: 2,
        totalPrice: 70,
        status: 'confirmed',
        event: {
          eventCode: 'MY-BOOK-01',
          name: 'Comedy Special',
        },
      });
    });

    it('allows the booking owner to cancel before the event starts and returns seats, rejecting double-cancel and other users', async () => {
      const event = await testDb.prisma.event.create({
        data: {
          eventCode: 'CANCEL-01',
          name: 'Rock Concert',
          venue: 'City Arena',
          category: 'concert',
          dateTime: futureDate(9),
          ticketPrice: 60,
          seatsAvailable: 10,
        },
      });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.booking.id;

      // Another user (and even admin) cannot cancel someone else's booking
      const otherUserRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userTwoToken}`);
      expect(otherUserRes.status).toBe(403);

      const adminOtherRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminOtherRes.status).toBe(403);

      // Owner cancels successfully
      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);
      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking.status).toBe('cancelled');

      const eventAfterCancel = await testDb.prisma.event.findUnique({ where: { id: event.id } });
      expect(eventAfterCancel?.seatsAvailable).toBe(10);

      // Cannot cancel twice
      const secondCancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);
      expect(secondCancelRes.status).toBe(400);

      const eventAfterSecondCancel = await testDb.prisma.event.findUnique({
        where: { id: event.id },
      });
      expect(eventAfterSecondCancel?.seatsAvailable).toBe(10);
    });

    it('forbids cancelling a booking after the event has already started', async () => {
      const event = await testDb.prisma.event.create({
        data: {
          eventCode: 'STARTED-01',
          name: 'Started Event',
          venue: 'Main Stage',
          category: 'conference',
          dateTime: futureDate(1),
          ticketPrice: 90,
          seatsAvailable: 10,
        },
      });

      const booking = await testDb.prisma.booking.create({
        data: {
          userId: userOneId,
          eventId: event.id,
          tickets: 2,
          totalPrice: 180,
          status: 'confirmed',
        },
      });

      // Move event date into the past to simulate event having started
      await testDb.prisma.event.update({
        where: { id: event.id },
        data: { dateTime: pastDate(1) },
      });

      const res = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/started|passed/i);
    });
  });
});
