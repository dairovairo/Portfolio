import { useTranslation } from '../i18n';

const HINT_KEYS = { none: 'tickets.hintNone', qr: 'tickets.hintQr', link: 'tickets.hintLink' };
const LABEL_KEYS = { none: 'tickets.modeNone', qr: 'tickets.modeQr', link: 'tickets.modeLink' };

// Campo "Entradas" de los formularios de crear y editar evento: sin entradas,
// entrada gratis con QR o enlace a la web de venta. Ver lib/tickets.js.
export default function TicketModeField({ mode, url, onChange, inputClassName }) {
  const { t } = useTranslation();

  return (
    <div>
      <label className="block text-xs font-mono text-surface-muted mb-1.5">{t('tickets.fieldLabel')}</label>
      <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label={t('tickets.fieldLabel')}>
        {Object.keys(LABEL_KEYS).map(id => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={mode === id}
            onClick={() => onChange(id, url)}
            className={`py-2 px-1.5 rounded-xl border text-xs font-display font-semibold transition-colors ${
              mode === id
                ? 'border-accent-primary bg-accent-primary/10 text-accent-glow'
                : 'border-surface-border text-surface-muted hover:text-surface-text'
            }`}
          >
            {t(LABEL_KEYS[id])}
          </button>
        ))}
      </div>
      <p className="text-[11px] text-surface-muted mt-1.5 leading-relaxed">{t(HINT_KEYS[mode] || HINT_KEYS.none)}</p>
      {mode === 'link' && (
        <input
          type="url"
          value={url}
          onChange={e => onChange('link', e.target.value)}
          placeholder={t('tickets.linkPh')}
          maxLength={500}
          className={`${inputClassName} mt-2`}
        />
      )}
    </div>
  );
}
