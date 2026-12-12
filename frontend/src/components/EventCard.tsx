import { Calendar, MapPin, Ticket, Users } from 'lucide-react';
import { EventItem } from '../types';

interface EventCardProps {
  event: EventItem;
  onBookClick: (event: EventItem) => void;
}

const CATEGORY_STYLES: Record<string, string> = {
  concert: 'bg-pink-50 text-pink-700 border-pink-200',
  conference: 'bg-sky-50 text-sky-700 border-sky-200',
  sports: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  theatre: 'bg-amber-50 text-amber-700 border-amber-200',
};

export function EventCard({ event, onBookClick }: EventCardProps) {
  const eventDate = new Date(event.dateTime);
  const hasStarted = eventDate.getTime() <= Date.now();
  const isSoldOut = event.seatsAvailable <= 0;
  const isDisabled = hasStarted || isSoldOut;

  const badgeStyle =
    CATEGORY_STYLES[event.category.toLowerCase()] ??
    'bg-indigo-50 text-indigo-700 border-indigo-200';

  const buttonLabel = hasStarted ? 'Event Started' : isSoldOut ? 'Sold Out' : 'Book Tickets';

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${badgeStyle}`}
          >
            {event.category}
          </span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-600">
            {event.eventCode}
          </span>
        </div>

        <h3 className="mt-3 text-lg font-bold text-slate-900">{event.name}</h3>

        <div className="mt-4 space-y-2.5 text-sm text-slate-600">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <span>{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
            <span>
              {eventDate.toLocaleDateString(undefined, {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}{' '}
              at{' '}
              {eventDate.toLocaleTimeString(undefined, {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-slate-400" />
            <span className={isSoldOut ? 'font-semibold text-rose-600' : 'font-medium text-slate-700'}>
              {isSoldOut ? '0 seats left (Sold Out)' : `${event.seatsAvailable} seats available`}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <span className="block text-xs text-slate-500">Ticket Price</span>
          <span className="text-xl font-extrabold text-slate-900">
            ${event.ticketPrice.toFixed(2)}
          </span>
        </div>

        <button
          type="button"
          disabled={isDisabled}
          onClick={() => onBookClick(event)}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            isDisabled
              ? 'cursor-not-allowed bg-slate-100 text-slate-400'
              : 'bg-indigo-600 text-white shadow-sm hover:bg-indigo-700'
          }`}
        >
          <Ticket className="h-4 w-4" />
          <span>{buttonLabel}</span>
        </button>
      </div>
    </article>
  );
}
