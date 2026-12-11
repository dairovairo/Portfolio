import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../i18n';
import { localeTag } from '../lib/locale';

// Entrada con QR de un evento (fase 138). El QR lleva `qr_payload`, que
// genera el servidor (GET /community/events/:id/ticket y /community/tickets);
// el escáner de la puerta leerá ese mismo formato.

export function formatTicketDate(iso, lang) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(localeTag(lang), {
    weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  });
}

function TicketQr({ payload, label }) {
  const [src, setSrc] = useState('');

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(payload, { width: 560, margin: 1, errorCorrectionLevel: 'M' })
      .then(url => { if (!cancelled) setSrc(url); })
      .catch(() => { if (!cancelled) setSrc(''); });
    return () => { cancelled = true; };
  }, [payload]);

  return (
    <div className="w-full aspect-square max-w-[280px] mx-auto bg-white rounded-2xl p-3 flex items-center justify-center">
      {src
        ? <img src={src} alt={label} className="w-full h-full [image-rendering:pixelated]" />
        : <div className="w-8 h-8 rounded-full border-2 border-slate-300 border-t-slate-600 animate-spin" />}
    </div>
  );
}

// Modal con la entrada. Recibe la entrada ya cargada (`ticket`) o el id del
// evento (`eventId`) para pedirla.
export function EventTicketModal({ ticket: initialTicket = null, eventId = null, onClose, showAllLink = true }) {
  const { t, lang } = useTranslation();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [ticket, setTicket] = useState(initialTicket);
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialTicket || !eventId) return;
    let cancelled = false;
    api.get(`/community/events/${eventId}/ticket`)
      .then(data => { if (!cancelled) setTicket(data.ticket); })
      .catch(err => { if (!cancelled) setError(err.message || t('tickets.errLoad')); });
    return () => { cancelled = true; };
  }, [eventId, initialTicket, t]);

  const event = ticket?.event;
  const cancelled = Boolean(event?.cancelled_at);
  const used = Boolean(ticket?.checked_in_at);

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div
        className="relative w-full sm:max-w-sm bg-surface-card border border-surface-border rounded-t-3xl sm:rounded-3xl max-h-[92vh] overflow-y-auto animate-slide-up pb-safe"
        onClick={e => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t('tickets.close')}
          className="absolute top-3 right-3 w-8 h-8 rounded-full text-surface-muted hover:text-surface-text hover:bg-surface-hover flex items-center justify-center text-lg leading-none"
        >
          ×
        </button>

        <div className="p-5 pt-6 space-y-4">
          <p className="text-[10px] font-mono uppercase tracking-widest text-accent-glow text-center">{t('tickets.ticketTitle')}</p>

          {error && <p className="text-sm text-red-400 text-center py-8">{error}</p>}
          {!error && !ticket && (
            <div className="py-16 flex justify-center">
              <div className="w-8 h-8 rounded-full border-2 border-accent-primary/30 border-t-accent-primary animate-spin" />
            </div>
          )}

          {ticket && (
            <>
              <div className="text-center space-y-1">
                <h2 className="font-display font-bold text-surface-text text-lg leading-tight">{event.title}</h2>
                <p className="text-xs text-surface-muted capitalize">{formatTicketDate(event.event_date, lang)}</p>
                {event.location && <p className="text-xs text-surface-muted truncate">📍 {event.location}</p>}
              </div>

              <div className={cancelled || used ? 'opacity-40 grayscale' : ''}>
                <TicketQr payload={ticket.qr_payload} label={t('tickets.qrAlt')} />
              </div>

              {cancelled && <p className="text-center text-sm font-display font-semibold text-red-400">{t('tickets.cancelled')}</p>}
              {!cancelled && used && <p className="text-center text-sm font-display font-semibold text-amber-300">{t('tickets.used')}</p>}

              <div className="flex items-center justify-between gap-3 bg-surface-bg border border-surface-border rounded-xl px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-[10px] font-mono uppercase text-surface-muted">{t('tickets.holder')}</p>
                  <p className="text-sm font-display font-semibold text-surface-text truncate">{profile?.username || '—'}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-[10px] font-mono uppercase text-surface-muted">{t('tickets.code')}</p>
                  <p className="text-sm font-mono font-semibold text-surface-text tracking-wider">{ticket.short_code}</p>
                </div>
              </div>

              <p className="text-[11px] text-surface-muted text-center leading-relaxed">{t('tickets.showAtDoor')}</p>

              {showAllLink && (
                <button
                  type="button"
                  onClick={() => { onClose(); navigate('/tickets'); }}
                  className="w-full py-2.5 rounded-xl border border-surface-border text-surface-muted hover:text-surface-text text-sm font-display font-semibold transition-colors"
                >
                  {t('tickets.seeAll')}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
