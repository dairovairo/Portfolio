import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BottomNav from '../components/BottomNav';
import { EventTicketModal, formatTicketDate } from '../components/EventTicket';
import { api } from '../lib/api';
import { useTranslation } from '../i18n';

// "Mis entradas" (fase 138): entradas con QR de los eventos a los que el
// usuario está apuntado y que aún no han terminado. Backend: GET
// /community/tickets.
export default function MyTicketsPage() {
  const { t, lang } = useTranslation();
  const navigate = useNavigate();
  const [tickets, setTickets] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null);

  useEffect(() => {
    let cancelled = false;
    api.get('/community/tickets')
      .then(data => { if (!cancelled) setTickets(data.tickets || []); })
      .catch(err => { if (!cancelled) setError(err.message || t('tickets.errLoad')); });
    return () => { cancelled = true; };
  }, [t]);

  return (
    <div className="min-h-screen bg-surface-bg noise pb-24">
      <header className="sticky top-0 z-40 bg-surface-bg/90 backdrop-blur-xl border-b border-surface-border pt-safe">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="w-9 h-9 rounded-xl border border-surface-border text-surface-text flex items-center justify-center flex-shrink-0"
            aria-label={t('tickets.back')}
          >
            ←
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="font-display font-bold text-surface-text text-lg">{t('tickets.pageTitle')}</h1>
            <p className="text-xs text-surface-muted font-mono">{t('tickets.pageSubtitle')}</p>
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 pt-4 space-y-3">
        {error && <p className="text-sm text-red-400 text-center py-10">{error}</p>}

        {!error && tickets === null && (
          <div className="py-16 flex justify-center">
            <div className="w-8 h-8 rounded-full border-2 border-accent-primary/30 border-t-accent-primary animate-spin" />
          </div>
        )}

        {tickets?.length === 0 && (
          <div className="text-center py-14 space-y-2">
            <p className="text-4xl" aria-hidden="true">🎟️</p>
            <p className="font-display font-semibold text-surface-text">{t('tickets.emptyTitle')}</p>
            <p className="text-sm text-surface-muted max-w-xs mx-auto leading-relaxed">{t('tickets.emptyBody')}</p>
          </div>
        )}

        {tickets?.map(ticket => (
          <button
            key={ticket.code}
            type="button"
            onClick={() => setOpen(ticket)}
            className="w-full text-left bg-surface-card border border-surface-border rounded-2xl p-3 flex items-center gap-3 hover:border-accent-primary/40 transition-colors"
          >
            {ticket.event.cover_image_url ? (
              <img src={ticket.event.cover_image_url} alt="" className="w-14 h-14 rounded-xl object-cover flex-shrink-0 border border-surface-border" />
            ) : (
              <span className="w-14 h-14 rounded-xl flex-shrink-0 flex items-center justify-center text-2xl bg-accent-primary/10 border border-accent-primary/20" aria-hidden="true">🎟️</span>
            )}
            <div className="flex-1 min-w-0">
              <p className="font-display font-semibold text-surface-text truncate">{ticket.event.title}</p>
              <p className="text-xs text-surface-muted capitalize truncate">{formatTicketDate(ticket.event.event_date, lang)}</p>
              {ticket.event.community_name && (
                <p className="text-[11px] text-surface-muted truncate">{ticket.event.community_name}</p>
              )}
            </div>
            <span className="text-xs font-display font-semibold text-accent-glow flex-shrink-0">{t('tickets.showBtn')}</span>
          </button>
        ))}
      </main>

      {open && <EventTicketModal ticket={open} onClose={() => setOpen(null)} showAllLink={false} />}
      <BottomNav />
    </div>
  );
}
