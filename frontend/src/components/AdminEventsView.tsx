import { Edit3, Plus, PlusCircle, Trash2 } from 'lucide-react';
import { EventItem } from '../types';

interface AdminEventsViewProps {
  events: EventItem[];
  includePast: boolean;
  onToggleIncludePast: (value: boolean) => void;
  onCreateClick: () => void;
  onEditClick: (event: EventItem) => void;
  onAddSeatsClick: (event: EventItem) => void;
  onDeleteClick: (event: EventItem) => void;
}

export function AdminEventsView({
  events,
  includePast,
  onToggleIncludePast,
  onCreateClick,
  onEditClick,
  onAddSeatsClick,
  onDeleteClick,
}: AdminEventsViewProps) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Admin Event Studio</h2>
          <p className="text-sm text-slate-500">
            Create new events, adjust pricing or schedules, replenish seats, or remove events.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={includePast}
              onChange={(e) => onToggleIncludePast(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Include Past Events</span>
          </label>

          <button
            type="button"
            onClick={onCreateClick}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            <span>Add Event</span>
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Code</th>
                <th className="px-5 py-3.5">Event</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">Date & Time</th>
                <th className="px-5 py-3.5">Price</th>
                <th className="px-5 py-3.5">Seats</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.map((ev) => (
                <tr key={ev.id} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-5 py-4 font-mono text-xs font-semibold text-slate-700">
                    {ev.eventCode}
                  </td>
                  <td className="px-5 py-4">
                    <div className="font-semibold text-slate-900">{ev.name}</div>
                    <div className="text-xs text-slate-500">{ev.venue}</div>
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 capitalize text-slate-600">
                    {ev.category}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                    {new Date(ev.dateTime).toLocaleString()}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-900">
                    ${ev.ticketPrice.toFixed(2)}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        ev.seatsAvailable > 0
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {ev.seatsAvailable}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onAddSeatsClick(ev)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        <PlusCircle className="h-3.5 w-3.5" />
                        <span>Add Seats</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditClick(ev)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteClick(ev)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {events.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                    No events found. Click "Add Event" to create one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
