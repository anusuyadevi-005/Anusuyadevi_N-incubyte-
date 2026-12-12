import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AuthPanel } from '../components/AuthPanel';
import { BookTicketsModal } from '../components/BookTicketsModal';
import { DeveloperBadge } from '../components/DeveloperBadge';
import { ETicketModal } from '../components/ETicketModal';
import { EventCard } from '../components/EventCard';
import { MyBookingsView } from '../components/MyBookingsView';
import { Navbar } from '../components/Navbar';
import { BookingItem, EventItem } from '../types';

const futureIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

const sampleEvent: EventItem = {
  id: 1,
  eventCode: 'CON-2026-01',
  name: 'Aurora Synthwave Night',
  venue: 'Metro Grand Arena',
  category: 'concert',
  dateTime: futureIso,
  ticketPrice: 75,
  seatsAvailable: 20,
};

describe('Frontend Components', () => {
  it('enables booking for upcoming available events and disables for sold-out or started events', async () => {
    const user = userEvent.setup();
    const onBook = vi.fn();

    const { rerender } = render(<EventCard event={sampleEvent} onBookClick={onBook} />);
    const bookBtn = screen.getByRole('button', { name: /book tickets/i });
    expect(bookBtn).toBeEnabled();
    await user.click(bookBtn);
    expect(onBook).toHaveBeenCalledWith(sampleEvent);

    rerender(
      <EventCard
        event={{ ...sampleEvent, seatsAvailable: 0 }}
        onBookClick={onBook}
      />
    );
    expect(screen.getByRole('button', { name: /sold out/i })).toBeDisabled();

    rerender(
      <EventCard
        event={{ ...sampleEvent, dateTime: pastIso, seatsAvailable: 10 }}
        onBookClick={onBook}
      />
    );
    expect(screen.getByRole('button', { name: /event started/i })).toBeDisabled();
  });

  it('updates total price and submits selected ticket count in BookTicketsModal', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <BookTicketsModal event={sampleEvent} onClose={onClose} onConfirm={onConfirm} />
    );

    expect(screen.getAllByText('$75.00')).toHaveLength(2);

    const plusBtn = screen.getByRole('button', { name: /increase tickets/i });
    await user.click(plusBtn);
    await user.click(plusBtn);

    expect(screen.getByText('$225.00')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(onConfirm).toHaveBeenCalledWith(1, 3);
  });

  it('shows Cancel button only for confirmed future bookings in MyBookingsView', () => {
    const bookings: BookingItem[] = [
      {
        id: 10,
        userId: 2,
        eventId: 1,
        tickets: 2,
        totalPrice: 150,
        status: 'confirmed',
        bookedAt: new Date().toISOString(),
        event: sampleEvent,
      },
      {
        id: 11,
        userId: 2,
        eventId: 2,
        tickets: 1,
        totalPrice: 75,
        status: 'cancelled',
        bookedAt: new Date().toISOString(),
        event: { ...sampleEvent, id: 2, eventCode: 'CON-2026-02', name: 'Cancelled Show' },
      },
      {
        id: 12,
        userId: 2,
        eventId: 3,
        tickets: 1,
        totalPrice: 75,
        status: 'confirmed',
        bookedAt: new Date().toISOString(),
        event: {
          ...sampleEvent,
          id: 3,
          eventCode: 'CON-2026-03',
          name: 'Past Show',
          dateTime: pastIso,
        },
      },
    ];

    render(
      <MyBookingsView bookings={bookings} loading={false} onCancelBooking={vi.fn()} />
    );

    const cancelButtons = screen.getAllByRole('button', { name: /^cancel$/i });
    expect(cancelButtons).toHaveLength(1);
  });

  it('hides Admin Studio tab for regular users and displays it for admins', () => {
    const onChangeTab = vi.fn();
    const { rerender } = render(
      <Navbar
        user={{ id: 1, name: 'Alex', email: 'alex@test.com', role: 'USER' }}
        activeTab="events"
        onChangeTab={onChangeTab}
        onLogout={vi.fn()}
      />
    );
    expect(screen.queryByRole('button', { name: /admin studio/i })).not.toBeInTheDocument();

    rerender(
      <Navbar
        user={{ id: 2, name: 'Admin', email: 'admin@test.com', role: 'ADMIN' }}
        activeTab="events"
        onChangeTab={onChangeTab}
        onLogout={vi.fn()}
      />
    );
    expect(screen.getByRole('button', { name: /admin studio/i })).toBeInTheDocument();
  });

  it('allows switching between Sign In and Create Account in AuthPanel', async () => {
    const user = userEvent.setup();
    render(<AuthPanel onAuthenticated={vi.fn()} />);

    expect(screen.queryByLabelText(/full name/i)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /create account/i }));
    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
  });

  it('shows View E-Ticket button only for confirmed bookings and renders QR pass modal', async () => {
    const user = userEvent.setup();
    const onViewTicket = vi.fn();

    const confirmedBooking: BookingItem = {
      id: 10,
      userId: 2,
      eventId: 1,
      tickets: 2,
      totalPrice: 150,
      status: 'confirmed',
      bookedAt: new Date().toISOString(),
      event: sampleEvent,
    };

    const cancelledBooking: BookingItem = {
      id: 11,
      userId: 2,
      eventId: 2,
      tickets: 1,
      totalPrice: 75,
      status: 'cancelled',
      bookedAt: new Date().toISOString(),
      event: { ...sampleEvent, id: 2, eventCode: 'CON-2026-02', name: 'Cancelled Show' },
    };

    render(
      <MyBookingsView
        bookings={[confirmedBooking, cancelledBooking]}
        loading={false}
        onCancelBooking={vi.fn()}
        onViewTicket={onViewTicket}
      />
    );

    const viewTicketButtons = screen.getAllByRole('button', { name: /view e-ticket/i });
    expect(viewTicketButtons).toHaveLength(1);

    await user.click(viewTicketButtons[0]);
    expect(onViewTicket).toHaveBeenCalledWith(confirmedBooking);

    render(
      <ETicketModal
        booking={confirmedBooking}
        holder={{ id: 2, name: 'Alex Rivera', email: 'alex@eventhub.local', role: 'USER' }}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText(/Pass ID: SP-CON-2026-01-0010/i)).toBeInTheDocument();
    expect(screen.getByText('Alex Rivera')).toBeInTheDocument();
    expect(screen.getByText('2 Guests')).toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.getByRole('img', { name: /QR code for SP-CON-2026-01-0010/i })
      ).toBeInTheDocument();
    });

    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    await user.click(screen.getByRole('button', { name: /print pass/i }));
    expect(printSpy).toHaveBeenCalledTimes(1);
    printSpy.mockRestore();
  });

  it('renders subtle DeveloperBadge attribution cleanly', () => {
    render(<DeveloperBadge variant="light" />);
    expect(screen.getByText(/developed by/i)).toBeInTheDocument();
    expect(screen.getByText('Anusuyadevi')).toBeInTheDocument();
  });
});
