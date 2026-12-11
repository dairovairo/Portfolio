import { useEffect, useRef, useState } from 'react';
import { useTranslation } from '../i18n';

// ── Cohete del evento cerca (pantalla de inicio) ────────────────────────────
// El evento Ultra del día (GET /community/notifications/today-event) se
// muestra siempre en la barra fina bajo el menú. Además, la primera vez que
// el usuario lo ve en este dispositivo, cruza la pantalla un cohete con una
// pancarta. Para que no canse:
//   · una sola vez por evento (se recuerdan los últimos SEEN_LIMIT),
//   · como mucho un cohete cada GAP_MS,
//   · nunca si el sistema pide reducir animaciones.
// Tocarlo hace lo mismo que tocar la barra (onOpen).
// Es una comodidad de este dispositivo, así que basta con localStorage: si no
// está disponible, el cohete simplemente no sale.

const SEEN_KEY = 'sb.eventRocket.seen';
const LAST_KEY = 'sb.eventRocket.lastAt';
const SEEN_LIMIT = 50;
const GAP_MS = 15 * 60 * 1000;
const DELAY_MS = 900;

function readSeen() {
  try {
    const list = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return null;
  }
}

// Decide si el cohete sale para este evento y, si sale, lo apunta.
function claimFlight(eventId) {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  const seen = readSeen();
  if (!seen || seen.includes(eventId)) return false;
  try {
    const lastAt = Number(localStorage.getItem(LAST_KEY) || 0);
    if (Date.now() - lastAt < GAP_MS) return false;
    localStorage.setItem(SEEN_KEY, JSON.stringify([eventId, ...seen].slice(0, SEEN_LIMIT)));
    localStorage.setItem(LAST_KEY, String(Date.now()));
    return true;
  } catch {
    return false;
  }
}

export default function EventRocketFlyover({ event, onOpen }) {
  const { t } = useTranslation();
  const [flying, setFlying] = useState(false);
  const timeoutRef = useRef(null);

  useEffect(() => {
    if (!event?.id || !claimFlight(event.id)) return undefined;
    timeoutRef.current = setTimeout(() => setFlying(true), DELAY_MS);
    return () => clearTimeout(timeoutRef.current);
  }, [event?.id]);

  if (!flying || !event) return null;

  return (
    <div className="fixed top-[16%] left-0 w-full pointer-events-none z-[60] overflow-hidden h-28 sm:h-32">
      <button
        type="button"
        onClick={() => { setFlying(false); onOpen(); }}
        onAnimationEnd={() => setFlying(false)}
        className="event-flyover pointer-events-auto absolute top-0 left-0 flex items-center cursor-pointer"
        title={event.title}
      >
        {/* Pancarta remolcada, detrás (a la izquierda) del cohete */}
        <span className="flex items-center gap-3 font-display px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl shadow-xl ring-1 ring-black/10 whitespace-nowrap -mr-2 relative bg-sky-400 text-slate-900">
          {event.cover_image_url ? (
            <img
              src={event.cover_image_url}
              alt=""
              className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg object-cover flex-shrink-0 shadow-md ring-2 ring-white/60"
            />
          ) : (
            <span className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg flex-shrink-0 flex items-center justify-center text-2xl bg-black/10 shadow-md ring-2 ring-white/60" aria-hidden="true">
              📍
            </span>
          )}
          <span className="flex flex-col items-start leading-tight">
            <span className="font-bold text-sm sm:text-lg">{t('home.rocketTitle')}</span>
            <span className="font-medium text-xs sm:text-sm opacity-90 max-w-[38vw] sm:max-w-[16rem] truncate">
              {event.title}
            </span>
          </span>
          <span className="absolute right-[-10px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[16px] border-y-transparent border-l-[11px] border-l-sky-400" />
        </span>
        {/* Cuerda de remolque */}
        <span className="w-6 h-[2px] bg-slate-400/70 flex-shrink-0" />
        <img
          src="/event-rocket.png"
          alt=""
          className="w-24 sm:w-28 h-auto object-contain flex-shrink-0 drop-shadow-lg"
        />
      </button>
    </div>
  );
}
