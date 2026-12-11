// Entradas de los eventos (fase 138). Un evento puede no tener entradas
// ('none'), dar una entrada gratis con QR a quien se apunte ('qr') o llevar a
// la web donde se venden ('link'). El servidor valida lo mismo en
// readTicketFields (server/routes/community.js).

export const TICKET_MODES = ['none', 'qr', 'link'];

export function ticketModeOf(event) {
  if (event?.tickets_enabled) return 'qr';
  if (event?.ticket_url) return 'link';
  return 'none';
}

// Igual que normalizeWebUrl del servidor: solo http(s) a un dominio con punto;
// sin esquema se asume https. Devuelve la URL limpia o null.
export function normalizeTicketUrl(value) {
  let raw = String(value || '').trim();
  if (!raw || raw.length > 500) return null;
  if (!/^https?:\/\//i.test(raw)) raw = `https://${raw}`;
  try {
    const parsed = new URL(raw);
    if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname.includes('.')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

// Para mostrar el enlace sin el https:// ni la barra final.
export function ticketHost(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}
