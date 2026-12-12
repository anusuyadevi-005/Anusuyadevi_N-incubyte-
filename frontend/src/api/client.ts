import { BookingItem, EventFormValues, EventItem, SearchFilters, User } from '../types';

const API_BASE = import.meta.env.VITE_API_URL ?? '/api';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(data.error ?? `Request failed (${response.status})`, response.status);
  }

  return data as T;
}

export const api = {
  register(payload: { name: string; email: string; password: string }) {
    return request<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return request<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getProfile(token: string) {
    return request<{ user: User }>('/auth/me', {}, token);
  },

  getEvents(token: string, includePast = false) {
    const qs = includePast ? '?includePast=true' : '';
    return request<{ events: EventItem[] }>(`/events${qs}`, {}, token);
  },

  searchEvents(token: string, filters: SearchFilters, includePast = false) {
    const params = new URLSearchParams();
    if (filters.name.trim()) params.set('name', filters.name.trim());
    if (filters.venue.trim()) params.set('venue', filters.venue.trim());
    if (filters.category.trim()) params.set('category', filters.category.trim());
    if (filters.startDate) params.set('startDate', filters.startDate);
    if (filters.endDate) params.set('endDate', filters.endDate);
    if (filters.minPrice !== '') params.set('minPrice', filters.minPrice);
    if (filters.maxPrice !== '') params.set('maxPrice', filters.maxPrice);
    if (includePast) params.set('includePast', 'true');

    const query = params.toString();
    return request<{ events: EventItem[] }>(
      `/events/search${query ? `?${query}` : ''}`,
      {},
      token
    );
  },

  createEvent(token: string, payload: EventFormValues) {
    return request<{ event: EventItem }>(
      '/events',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    );
  },

  updateEvent(token: string, id: number, payload: Partial<EventFormValues>) {
    return request<{ event: EventItem }>(
      `/events/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token
    );
  },

  deleteEvent(token: string, id: number) {
    return request<{ message: string; id: number }>(
      `/events/${id}`,
      {
        method: 'DELETE',
      },
      token
    );
  },

  bookTickets(token: string, eventId: number, tickets: number) {
    return request<{ booking: BookingItem }>(
      `/events/${eventId}/book`,
      {
        method: 'POST',
        body: JSON.stringify({ tickets }),
      },
      token
    );
  },

  addSeats(token: string, eventId: number, seats: number) {
    return request<{ event: EventItem }>(
      `/events/${eventId}/add-seats`,
      {
        method: 'POST',
        body: JSON.stringify({ seats }),
      },
      token
    );
  },

  getMyBookings(token: string) {
    return request<{ bookings: BookingItem[] }>('/bookings/me', {}, token);
  },

  cancelBooking(token: string, bookingId: number) {
    return request<{ booking: BookingItem }>(
      `/bookings/${bookingId}/cancel`,
      {
        method: 'POST',
      },
      token
    );
  },
};
