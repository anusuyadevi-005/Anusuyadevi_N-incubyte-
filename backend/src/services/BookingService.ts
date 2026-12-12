import { Event } from '@prisma/client';
import { ValidationError } from '../errors/AppError';
import { BookingWithEvent, IBookingRepository } from '../repositories/BookingRepository';

/**
 * Coordinates booking creation, seat additions, and cancellation business rules.
 */
export class BookingService {
  constructor(private readonly bookingRepository: IBookingRepository) {}

  async bookTickets(
    userId: number,
    eventId: number,
    rawTickets: unknown
  ): Promise<BookingWithEvent> {
    const tickets = this.requirePositiveWholeNumber(rawTickets, 'tickets');
    return this.bookingRepository.bookTicketsTransaction(userId, eventId, tickets);
  }

  async addSeats(eventId: number, rawSeats: unknown): Promise<Event> {
    const seats = this.requirePositiveWholeNumber(rawSeats, 'seats');
    return this.bookingRepository.addSeatsTransaction(eventId, seats);
  }

  async getMyBookings(userId: number): Promise<BookingWithEvent[]> {
    return this.bookingRepository.findUserBookings(userId);
  }

  async cancelBooking(bookingId: number, userId: number): Promise<BookingWithEvent> {
    return this.bookingRepository.cancelBookingTransaction(bookingId, userId);
  }

  private requirePositiveWholeNumber(value: unknown, fieldName: string): number {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
      throw new ValidationError(`${fieldName} must be a whole number of at least 1`);
    }
    return value;
  }
}
