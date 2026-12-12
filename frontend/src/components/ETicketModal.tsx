import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Calendar, CheckCircle2, Download, MapPin, Printer, Ticket, User as UserIcon, X } from 'lucide-react';
import { BookingItem, User } from '../types';

interface ETicketModalProps {
  booking: BookingItem;
  holder: User;
  onClose: () => void;
}

export function ETicketModal({ booking, holder, onClose }: ETicketModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const passReference = `SP-${booking.event.eventCode}-${String(booking.id).padStart(4, '0')}`;
  const eventDate = new Date(booking.event.dateTime);

  useEffect(() => {
    let active = true;
    const qrPayload = JSON.stringify({
      passId: passReference,
      bookingId: booking.id,
      eventCode: booking.event.eventCode,
      event: booking.event.name,
      holder: holder.name,
      tickets: booking.tickets,
      totalPaid: booking.totalPrice,
      status: booking.status,
    });

    QRCode.toDataURL(qrPayload, {
      width: 220,
      margin: 2,
      color: {
        dark: '#1e1b4b',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [booking, holder.name, passReference]);

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `${passReference}.png`;
    link.click();
  };

  const handlePrintPass = () => {
    const previousTitle = document.title;
    document.title = `${passReference} - ${booking.event.name}`;
    try {
      window.print();
    } finally {
      document.title = previousTitle;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm print:static print:inset-auto print:block print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="eticket-modal-title"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl print:mx-auto print:border print:border-slate-300 print:shadow-none">
        {/* Top Ticket Header */}
        <div className="relative bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 px-6 py-5 text-white">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider">
                <Ticket className="h-3.5 w-3.5" />
                <span>StagePass E-Ticket</span>
              </div>
              <h2 id="eticket-modal-title" className="mt-2 text-xl font-extrabold leading-snug">
                {booking.event.name}
              </h2>
              <p className="mt-0.5 font-mono text-xs text-indigo-100">Pass ID: {passReference}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close e-ticket dialog"
              className="rounded-lg bg-white/10 p-1.5 text-white transition hover:bg-white/20 print:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Ticket Body */}
        <div className="p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-3 text-sm">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Ticket Holder
                </span>
                <div className="mt-1 flex items-center gap-1.5 font-semibold text-slate-900">
                  <UserIcon className="h-4 w-4 text-indigo-600" />
                  <span>{holder.name}</span>
                </div>
                <div className="text-xs text-slate-500">{holder.email}</div>
              </div>

              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Venue
                </span>
                <div className="mt-1 flex items-start gap-1.5 font-medium text-slate-800">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                  <span>{booking.event.venue}</span>
                </div>
              </div>

              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Date & Time
                </span>
                <div className="mt-1 flex items-center gap-1.5 font-medium text-slate-800">
                  <Calendar className="h-4 w-4 shrink-0 text-indigo-600" />
                  <span>{eventDate.toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Event Code</span>
                <span className="font-mono font-semibold text-slate-900">
                  {booking.event.eventCode}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Category</span>
                <span className="capitalize font-semibold text-slate-900">
                  {booking.event.category}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Admit</span>
                <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 font-bold text-indigo-700">
                  {booking.tickets} {booking.tickets === 1 ? 'Guest' : 'Guests'}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-200 pt-2">
                <span className="text-slate-500">Total Paid</span>
                <span className="text-base font-extrabold text-slate-900">
                  ${booking.totalPrice.toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          {/* Perforated Tear Line */}
          <div className="relative my-6 flex items-center">
            <div className="-ml-9 h-6 w-6 rounded-full bg-slate-950/70 print:hidden" />
            <div className="w-full border-t-2 border-dashed border-slate-200" />
            <div className="-mr-9 h-6 w-6 rounded-full bg-slate-950/70 print:hidden" />
          </div>

          {/* QR Verification Section */}
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-28 w-28 items-center justify-center rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR code for ${passReference}`}
                    className="h-full w-full rounded-lg"
                  />
                ) : (
                  <span className="text-xs text-slate-400">Generating QR...</span>
                )}
              </div>
              <div>
                <div className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Verified Entry Pass</span>
                </div>
                <p className="mt-1.5 max-w-[200px] text-xs text-slate-500">
                  Present this QR code at the venue entrance for instant ticket validation.
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Booked {new Date(booking.bookedAt).toLocaleString()}
                </p>
              </div>
            </div>

            <div className="flex w-full gap-2 sm:w-auto sm:flex-col print:hidden">
              <button
                type="button"
                onClick={handleDownloadQr}
                disabled={!qrDataUrl}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download QR</span>
              </button>
              <button
                type="button"
                onClick={handlePrintPass}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print Pass</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
