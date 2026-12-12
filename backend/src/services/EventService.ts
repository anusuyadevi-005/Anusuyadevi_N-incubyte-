import { Event } from '@prisma/client';
import { ConflictError, NotFoundError, ValidationError } from '../errors/AppError';
import {
  CreateEventRecord,
  IEventRepository,
  UpdateEventRecord,
} from '../repositories/EventRepository';

export interface CreateEventInput {
  eventCode?: unknown;
  name?: unknown;
  venue?: unknown;
  category?: unknown;
  dateTime?: unknown;
  ticketPrice?: unknown;
  seatsAvailable?: unknown;
}

export type UpdateEventInput = Partial<CreateEventInput>;

export interface SearchEventsQuery {
  name?: unknown;
  venue?: unknown;
  category?: unknown;
  startDate?: unknown;
  endDate?: unknown;
  minPrice?: unknown;
  maxPrice?: unknown;
  includePast?: unknown;
}

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Encapsulates business rules and validation for managing and searching events.
 */
export class EventService {
  constructor(private readonly eventRepository: IEventRepository) {}

  async createEvent(input: CreateEventInput): Promise<Event> {
    const validated = this.validateCreateInput(input);

    const existing = await this.eventRepository.findByCode(validated.eventCode);
    if (existing) {
      throw new ConflictError(`An event with event code "${validated.eventCode}" already exists`);
    }

    return this.eventRepository.create(validated);
  }

  async listUpcomingEvents(includePast = false): Promise<Event[]> {
    return this.eventRepository.findUpcoming(new Date(), includePast);
  }

  async searchEvents(query: SearchEventsQuery): Promise<Event[]> {
    const name = this.optionalTrimmedString(query.name);
    const venue = this.optionalTrimmedString(query.venue);
    const category = this.optionalTrimmedString(query.category);
    const includePast = query.includePast === 'true' || query.includePast === true;

    const startDate = this.parseOptionalDate(query.startDate, 'startDate', false);
    const endDate = this.parseOptionalDate(query.endDate, 'endDate', true);
    if (startDate && endDate && startDate > endDate) {
      throw new ValidationError('startDate cannot be after endDate');
    }

    const minPrice = this.parseOptionalNonNegativeNumber(query.minPrice, 'minPrice');
    const maxPrice = this.parseOptionalNonNegativeNumber(query.maxPrice, 'maxPrice');
    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      throw new ValidationError('minPrice cannot exceed maxPrice');
    }

    return this.eventRepository.search({
      name,
      venue,
      category,
      startDate,
      endDate,
      minPrice,
      maxPrice,
      includePast,
      now: new Date(),
    });
  }

  async updateEvent(id: number, input: UpdateEventInput): Promise<Event> {
    const existingEvent = await this.eventRepository.findById(id);
    if (!existingEvent) {
      throw new NotFoundError(`Event with ID ${id} was not found`);
    }

    const updateData = this.validateUpdateInput(input);

    if (updateData.eventCode !== undefined) {
      const codeOwner = await this.eventRepository.findByCode(updateData.eventCode);
      if (codeOwner && codeOwner.id !== id) {
        throw new ConflictError(
          `An event with event code "${updateData.eventCode}" already exists`
        );
      }
    }

    return this.eventRepository.update(id, updateData);
  }

  async deleteEvent(id: number): Promise<void> {
    const existingEvent = await this.eventRepository.findById(id);
    if (!existingEvent) {
      throw new NotFoundError(`Event with ID ${id} was not found`);
    }
    await this.eventRepository.delete(id);
  }

  private validateCreateInput(input: CreateEventInput): CreateEventRecord {
    const eventCode = this.requireNonEmptyString(input.eventCode, 'eventCode');
    const name = this.requireNonEmptyString(input.name, 'name');
    const venue = this.requireNonEmptyString(input.venue, 'venue');
    const category = this.requireNonEmptyString(input.category, 'category').toLowerCase();
    const dateTime = this.parseRequiredDate(input.dateTime, 'dateTime');
    const ticketPrice = this.parseRequiredNonNegativeNumber(input.ticketPrice, 'ticketPrice');
    const seatsAvailable = this.parseRequiredNonNegativeInteger(
      input.seatsAvailable,
      'seatsAvailable'
    );

    return {
      eventCode,
      name,
      venue,
      category,
      dateTime,
      ticketPrice,
      seatsAvailable,
    };
  }

  private validateUpdateInput(input: UpdateEventInput): UpdateEventRecord {
    const data: UpdateEventRecord = {};

    if (input.eventCode !== undefined) {
      data.eventCode = this.requireNonEmptyString(input.eventCode, 'eventCode');
    }
    if (input.name !== undefined) {
      data.name = this.requireNonEmptyString(input.name, 'name');
    }
    if (input.venue !== undefined) {
      data.venue = this.requireNonEmptyString(input.venue, 'venue');
    }
    if (input.category !== undefined) {
      data.category = this.requireNonEmptyString(input.category, 'category').toLowerCase();
    }
    if (input.dateTime !== undefined) {
      data.dateTime = this.parseRequiredDate(input.dateTime, 'dateTime');
    }
    if (input.ticketPrice !== undefined) {
      data.ticketPrice = this.parseRequiredNonNegativeNumber(input.ticketPrice, 'ticketPrice');
    }
    if (input.seatsAvailable !== undefined) {
      data.seatsAvailable = this.parseRequiredNonNegativeInteger(
        input.seatsAvailable,
        'seatsAvailable'
      );
    }

    if (Object.keys(data).length === 0) {
      throw new ValidationError('At least one updatable field must be provided');
    }

    return data;
  }

  private requireNonEmptyString(value: unknown, field: string): string {
    if (typeof value !== 'string' || value.trim().length === 0) {
      throw new ValidationError(`${field} must be a non-empty string`);
    }
    return value.trim();
  }

  private optionalTrimmedString(value: unknown): string | undefined {
    if (typeof value !== 'string') {
      return undefined;
    }
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }

  private parseRequiredDate(value: unknown, field: string): Date {
    if (typeof value !== 'string' || value.trim().length === 0) {
      throw new ValidationError(`${field} must be a valid ISO date/time string`);
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      throw new ValidationError(`${field} must be a valid date/time`);
    }
    return parsed;
  }

  private parseOptionalDate(
    value: unknown,
    field: string,
    endOfDayIfDateOnly: boolean
  ): Date | undefined {
    if (value === undefined || value === '') {
      return undefined;
    }
    if (typeof value !== 'string') {
      throw new ValidationError(`${field} must be a valid date string`);
    }
    const trimmed = value.trim();
    if (DATE_ONLY_REGEX.test(trimmed)) {
      const suffix = endOfDayIfDateOnly ? 'T23:59:59.999Z' : 'T00:00:00.000Z';
      return new Date(`${trimmed}${suffix}`);
    }
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      throw new ValidationError(`${field} must be a valid date`);
    }
    return parsed;
  }

  private parseRequiredNonNegativeNumber(value: unknown, field: string): number {
    const num = typeof value === 'number' ? value : Number(value);
    if (value === '' || value === null || value === undefined || !Number.isFinite(num) || num < 0) {
      throw new ValidationError(`${field} must be a non-negative number`);
    }
    return num;
  }

  private parseOptionalNonNegativeNumber(value: unknown, field: string): number | undefined {
    if (value === undefined || value === '') {
      return undefined;
    }
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0) {
      throw new ValidationError(`${field} must be a non-negative number`);
    }
    return num;
  }

  private parseRequiredNonNegativeInteger(value: unknown, field: string): number {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
      throw new ValidationError(`${field} must be a whole number of at least 0`);
    }
    return value;
  }
}
