-- ============================================================
-- SocialBattery — Phase 138: entradas con QR y enlace de venta
-- Run this in Supabase SQL Editor DESPUÉS de la phase 137 (idempotente)
-- ============================================================
--
-- EJECÚTALA ANTES de desplegar el código de esta fase: la página del evento
-- ya lee las columnas nuevas.
--
-- 1. Un evento puede dar entrada gratis con QR a quien se apunte
--    (tickets_enabled) o llevar a la web donde se venden (ticket_url).
-- 2. event_tickets guarda el código de cada entrada. Solo la usa el
--    servidor: community_event_attendees es pública y el código no puede
--    estar ahí. Al desapuntarse, la entrada se borra sola.
-- 3. Contador y registro de clics en "Comprar entradas" para el panel.

ALTER TABLE community_events
  ADD COLUMN IF NOT EXISTS tickets_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS ticket_url TEXT,
  ADD COLUMN IF NOT EXISTS ticket_url_click_count INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS event_tickets (
  event_id      UUID NOT NULL,
  user_id       UUID NOT NULL,
  -- 32 caracteres hexadecimales aleatorios (122 bits): imposible de adivinar.
  code          TEXT NOT NULL DEFAULT replace(gen_random_uuid()::text, '-', ''),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- Para el escáner de la puerta (más adelante).
  checked_in_at TIMESTAMPTZ,
  PRIMARY KEY (event_id, user_id),
  FOREIGN KEY (event_id, user_id)
    REFERENCES community_event_attendees(event_id, user_id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_event_tickets_code ON event_tickets(code);
CREATE INDEX IF NOT EXISTS idx_event_tickets_user ON event_tickets(user_id);

-- Solo el servidor (service key): sin policies y sin permisos para la app.
ALTER TABLE event_tickets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON event_tickets FROM anon, authenticated;

CREATE OR REPLACE FUNCTION increment_event_ticket_url_clicks(p_id UUID)
RETURNS VOID
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE community_events
     SET ticket_url_click_count = ticket_url_click_count + 1
   WHERE id = p_id;
$$;

REVOKE ALL ON FUNCTION increment_event_ticket_url_clicks(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION increment_event_ticket_url_clicks(UUID) TO service_role;

-- Nuevo tipo en el registro de métricas. Se quita el CHECK anterior se llame
-- como se llame y se pone uno con la lista completa. NOT VALID: no revisa
-- filas antiguas, solo las nuevas.
DO $$
DECLARE c RECORD;
BEGIN
  FOR c IN
    SELECT conname FROM pg_constraint
     WHERE conrelid = 'public.promo_metric_events'::regclass
       AND contype = 'c'
       AND pg_get_constraintdef(oid) ILIKE '%kind%'
  LOOP
    EXECUTE format('ALTER TABLE public.promo_metric_events DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

ALTER TABLE promo_metric_events
  ADD CONSTRAINT promo_metric_events_kind_check CHECK (kind IN (
    'event_url_click', 'ultra_banner_view', 'ultra_banner_click', 'community_url_click',
    'event_ticket_click'
  )) NOT VALID;

NOTIFY pgrst, 'reload schema';
