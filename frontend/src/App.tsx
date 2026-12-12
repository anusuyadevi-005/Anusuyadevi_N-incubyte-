import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, CheckCircle2, AlertCircle } from 'lucide-react';
import { api, ApiError } from './api/client';
import { AddSeatsModal } from './components/AddSeatsModal';
import { AdminEventsView } from './components/AdminEventsView';
import { AuthPanel } from './components/AuthPanel';
import { BookTicketsModal } from './components/BookTicketsModal';
import { DeveloperBadge } from './components/DeveloperBadge';
import { ETicketModal } from './components/ETicketModal';
import { EventCard } from './components/EventCard';
import { EventFormModal } from './components/EventFormModal';
import { EventSearchBar } from './components/EventSearchBar';
import { MyBookingsView } from './components/MyBookingsView';
import { ActiveTab, Navbar } from './components/Navbar';
import { BookingItem, EventFormValues, EventItem, SearchFilters, User } from './types';

const TOKEN_STORAGE_KEY = 'stagepass_jwt_token';

const EMPTY_FILTERS: SearchFilters = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

export function App() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState<User | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(Boolean(token));

  const [activeTab, setActiveTab] = useState<ActiveTab>('events');
  const [events, setEvents] = useState<EventItem[]>([]);
  const [adminEvents, setAdminEvents] = useState<EventItem[]>([]);
  const [includePastAdmin, setIncludePastAdmin] = useState(false);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [filters, setFilters] = useState<SearchFilters>(EMPTY_FILTERS);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [loadingBookings, setLoadingBookings] = useState(false);

  const [bookingTarget, setBookingTarget] = useState<EventItem | null>(null);
  const [eTicketTarget, setETicketTarget] = useState<BookingItem | null>(null);
  const [eventFormTarget, setEventFormTarget] = useState<EventItem | null | undefined>(undefined);
  const [addSeatsTarget, setAddSeatsTarget] = useState<EventItem | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  }, []);

  const handleLogout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setEvents([]);
    setBookings([]);
    setActiveTab('events');
  }, []);

  useEffect(() => {
    if (!token) {
      setAuthChecking(false);
      return;
    }
    let cancelled = false;
    api
      .getProfile(token)
      .then((res) => {
        if (!cancelled) {
          setUser(res.user);
        }
      })
      .catch(() => {
        if (!cancelled) {
          handleLogout();
        }
      })
      .finally(() => {
        if (!cancelled) {
          setAuthChecking(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token, handleLogout]);

  const loadUpcomingEvents = useCallback(async () => {
    if (!token) return;
    setLoadingEvents(true);
    try {
      const res = await api.getEvents(token, false);
      setEvents(res.events);
    } catch (err) {
      showToast('error', err instanceof ApiError ? err.message : 'Failed to load events');
    } finally {
      setLoadingEvents(false);
    }
  }, [token, showToast]);

  const loadAdminEvents = useCallback(async () => {
    if (!token || user?.role !== 'ADMIN') return;
    try {
      const res = await api.getEvents(token, includePastAdmin);
      setAdminEvents(res.events);
    } catch (err) {
      showToast('error', err instanceof ApiError ? err.message : 'Failed to load admin events');
    }
  }, [token, user?.role, includePastAdmin, showToast]);

  const loadMyBookings = useCallback(async () => {
    if (!token) return;
    setLoadingBookings(true);
    try {
      const res = await api.getMyBookings(token);
      setBookings(res.bookings);
    } catch (err) {
      showToast('error', err instanceof ApiError ? err.message : 'Failed to load bookings');
    } finally {
      setLoadingBookings(false);
    }
  }, [token, showToast]);

  useEffect(() => {
    if (user && token) {
      loadUpcomingEvents();
      loadMyBookings();
    }
  }, [user, token, loadUpcomingEvents, loadMyBookings]);

  useEffect(() => {
    if (user?.role === 'ADMIN' && activeTab === 'admin') {
      loadAdminEvents();
    }
  }, [user?.role, activeTab, loadAdminEvents]);

  const handleAuthenticated = (newToken: string, loggedInUser: User) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
    setToken(newToken);
    setUser(loggedInUser);
  };

  const handleSearch = async () => {
    if (!token) return;
    setLoadingEvents(true);
    try {
      const hasAnyFilter = Object.values(filters).some((v) => v.trim() !== '');
      const res = hasAnyFilter
        ? await api.searchEvents(token, filters)
        : await api.getEvents(token);
      setEvents(res.events);
    } catch (err) {
      showToast('error', err instanceof ApiError ? err.message : 'Search failed');
    } finally {
      setLoadingEvents(false);
    }
  };

  const handleResetFilters = async () => {
    setFilters(EMPTY_FILTERS);
    if (!token) return;
    setLoadingEvents(true);
    try {
      const res = await api.getEvents(token);
      setEvents(res.events);
    } finally {
      setLoadingEvents(false);
    }
  };

  const handleConfirmBooking = async (eventId: number, tickets: number) => {
    if (!token) return;
    await api.bookTickets(token, eventId, tickets);
    setBookingTarget(null);
    showToast('success', `Successfully booked ${tickets} ${tickets === 1 ? 'ticket' : 'tickets'}!`);
    await Promise.all([loadUpcomingEvents(), loadMyBookings()]);
  };

  const handleCancelBooking = async (bookingId: number) => {
    if (!token) return;
    try {
      await api.cancelBooking(token, bookingId);
      showToast('success', 'Booking cancelled and seats restored.');
      await Promise.all([loadMyBookings(), loadUpcomingEvents()]);
    } catch (err) {
      showToast('error', err instanceof ApiError ? err.message : 'Unable to cancel booking');
    }
  };

  const handleSaveEvent = async (values: EventFormValues, existingId?: number) => {
    if (!token) return;
    if (existingId) {
      await api.updateEvent(token, existingId, values);
      showToast('success', 'Event updated successfully.');
    } else {
      await api.createEvent(token, values);
      showToast('success', 'New event created successfully.');
    }
    setEventFormTarget(undefined);
    await Promise.all([loadAdminEvents(), loadUpcomingEvents()]);
  };

  const handleAddSeats = async (eventId: number, seats: number) => {
    if (!token) return;
    await api.addSeats(token, eventId, seats);
    setAddSeatsTarget(null);
    showToast('success', `Added ${seats} seats.`);
    await Promise.all([loadAdminEvents(), loadUpcomingEvents()]);
  };

  const handleDeleteEvent = async (event: EventItem) => {
    if (!token) return;
    if (!window.confirm(`Delete "${event.name}" (${event.eventCode})?`)) {
      return;
    }
    try {
      await api.deleteEvent(token, event.id);
      showToast('success', `Deleted event "${event.name}".`);
      await Promise.all([loadAdminEvents(), loadUpcomingEvents(), loadMyBookings()]);
    } catch (err) {
      showToast('error', err instanceof ApiError ? err.message : 'Failed to delete event');
    }
  };

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-600">
        Restoring session...
      </div>
    );
  }

  if (!user || !token) {
    return <AuthPanel onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 print:min-h-0 print:bg-white">
      <div className="print:hidden">
        <Navbar user={user} activeTab={activeTab} onChangeTab={setActiveTab} onLogout={handleLogout} />

        {toast && (
          <div className="fixed bottom-5 right-5 z-50">
            <div
              role="status"
              className={`flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-semibold shadow-lg ${
                toast.type === 'success'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-rose-600 text-white'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <AlertCircle className="h-4 w-4" />
              )}
              <span>{toast.message}</span>
            </div>
          </div>
        )}

        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {activeTab === 'events' && (
          <div className="space-y-6">
            <section className="rounded-3xl bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 p-8 text-white shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-3xl font-extrabold tracking-tight">Upcoming Events</h1>
                  <p className="mt-1.5 text-indigo-100">
                    Browse curated concerts, conferences, sports, and theatre shows ready for instant booking.
                  </p>
                </div>
                <div className="rounded-2xl bg-white/15 px-4 py-2.5 text-sm font-semibold backdrop-blur-sm">
                  {events.length} {events.length === 1 ? 'Event' : 'Events'} Available
                </div>
              </div>
            </section>

            <EventSearchBar
              filters={filters}
              onChange={setFilters}
              onSearch={handleSearch}
              onReset={handleResetFilters}
            />

            {loadingEvents ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500">
                Loading upcoming events...
              </div>
            ) : events.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
                <CalendarDays className="mx-auto h-10 w-10 text-slate-300" />
                <h2 className="mt-3 text-lg font-semibold text-slate-800">No matching events found</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Try adjusting your search filters or check back soon for newly listed events.
                </p>
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {events.map((event) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    onBookClick={(selected) => setBookingTarget(selected)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'bookings' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">My Bookings</h1>
              <p className="mt-1 text-sm text-slate-500">
                View your confirmed reservations and cancel eligible upcoming bookings anytime before start.
              </p>
            </div>
            <MyBookingsView
              bookings={bookings}
              loading={loadingBookings}
              onCancelBooking={handleCancelBooking}
              onViewTicket={(booking) => setETicketTarget(booking)}
            />
          </div>
        )}

        {activeTab === 'admin' && user.role === 'ADMIN' && (
          <AdminEventsView
            events={adminEvents}
            includePast={includePastAdmin}
            onToggleIncludePast={setIncludePastAdmin}
            onCreateClick={() => setEventFormTarget(null)}
            onEditClick={(event) => setEventFormTarget(event)}
            onAddSeatsClick={(event) => setAddSeatsTarget(event)}
            onDeleteClick={handleDeleteEvent}
          />
        )}
        </main>
        <DeveloperBadge variant="light" />
      </div>

      {bookingTarget && (
        <BookTicketsModal
          event={bookingTarget}
          onClose={() => setBookingTarget(null)}
          onConfirm={handleConfirmBooking}
        />
      )}

      {eTicketTarget && (
        <ETicketModal
          booking={eTicketTarget}
          holder={user}
          onClose={() => setETicketTarget(null)}
        />
      )}

      {eventFormTarget !== undefined && (
        <EventFormModal
          initialEvent={eventFormTarget}
          onClose={() => setEventFormTarget(undefined)}
          onSubmit={handleSaveEvent}
        />
      )}

      {addSeatsTarget && (
        <AddSeatsModal
          event={addSeatsTarget}
          onClose={() => setAddSeatsTarget(null)}
          onConfirm={handleAddSeats}
        />
      )}
    </div>
  );
}

export default App;
