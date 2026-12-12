import { Booking, Event, PrismaClient } from '@prisma/client';
import { ForbiddenError, NotFoundError, ValidationError } from '../errors/AppError';

export type BookingWithEvent = Booking & { event: Event };

export interface IBookingRepository {
  findUserBookings(userId: number): Promise<BookingWithEvent[]>;
  bookTicketsTransaction(userId: number, eventId: number, tickets: number): Promise<BookingWithEvent>;
  addSeatsTransaction(eventId: number, seats: number): Promise<Event>;
  cancelBookingTransaction(bookingId: number, userId: number): Promise<BookingWithEvent>;
}

/**
 * Prisma-backed repository executing transactional seat updates and booking persistence.
 */
export class PrismaBookingRepository implements IBookingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findUserBookings(userId: number): Promise<BookingWithEvent[]> {
    return this.prisma.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { bookedAt: 'desc' },
    });
  }

  async bookTicketsTransaction(
    userId: number,
    eventId: number,
    tickets: number
  ): Promise<BookingWithEvent> {
    return this.prisma.$transaction(async (tx) => {
      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) {
        throw new NotFoundError(`Event with ID ${eventId} was not found`);
      }

      if (event.dateTime <= new Date()) {
        throw new ValidationError('Cannot book tickets for an event that has already started or passed');
      }

      if (tickets > event.seatsAvailable) {
        throw new ValidationError(
          `Not enough seats available. Requested ${tickets}, but only ${event.seatsAvailable} available`
        );
      }

      // Atomic conditional decrement guards against concurrent overbooking.
      const updated = await tx.event.updateMany({
        where: {
          id: eventId,
          seatsAvailable: { gte: tickets },
        },
        data: {
          seatsAvailable: { decrement: tickets },
        },
      });

      if (updated.count === 0) {
        throw new ValidationError('Not enough seats available for this booking');
      }

      const totalPrice = Number((event.ticketPrice * tickets).toFixed(2));

      return tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          totalPrice,
          status: 'confirmed',
        },
        include: { event: true },
      });
    });
  }

  async addSeatsTransaction(eventId: number, seats: number): Promise<Event> {
    return this.prisma.$transaction(async (tx) => {
      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) {
        throw new NotFoundError(`Event with ID ${eventId} was not found`);
      }

      return tx.event.update({
        where: { id: eventId },
        data: { seatsAvailable: { increment: seats } },
      });
    });
  }

  async cancelBookingTransaction(bookingId: number, userId: number): Promise<BookingWithEvent> {
    return this.prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: true },
      });

      if (!booking) {
        throw new NotFoundError(`Booking with ID ${bookingId} was not found`);
      }

      if (booking.userId !== userId) {
        throw new ForbiddenError('Only the user who made this booking can cancel it');
      }

      if (booking.status === 'cancelled') {
        throw new ValidationError('This booking has already been cancelled');
      }

      if (booking.event.dateTime <= new Date()) {
        throw new ValidationError('Cannot cancel a booking after the event has already started');
      }

      await tx.event.update({
        where: { id: booking.eventId },
        data: { seatsAvailable: { increment: booking.tickets } },
      });

      return tx.booking.update({
        where: { id: bookingId },
        data: {
          status: 'cancelled',
          cancelledAt: new Date(),
        },
        include: { event: true },
      });
    });
  }
}
