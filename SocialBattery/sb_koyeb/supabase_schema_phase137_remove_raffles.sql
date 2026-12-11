-- ============================================================
-- SocialBattery — Phase 137: fuera los sorteos
-- Run this in Supabase SQL Editor DESPUÉS de la phase 136 (idempotente)
-- ============================================================
--
-- La app ya no tiene sorteos. Esta fase hace que los contadores de límites
-- solo cuenten eventos: un sorteo que siguiera abierto ya no se puede cerrar
-- desde la app y ocuparía hueco hasta su fecha de fin.
--
-- No borra nada: las tablas de sorteos (community_raffles, raffle_*,
-- community_raffle_*) se quedan como estaban por si hiciera falta consultar
-- algo. Al final hay un bloque comentado para borrarlas cuando quieras.

-- Eventos vivos de una comunidad. Un evento cancelado deja de ocupar hueco.
CREATE OR REPLACE FUNCTION community_active_activity_count(p_community_id UUID)
RETURNS INTEGER
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COUNT(*)::INTEGER FROM community_events
   WHERE community_id = p_community_id
     AND cancelled_at IS NULL
     AND COALESCE(ends_at, event_date) > NOW();
$$;

-- Eventos vivos de un usuario entre todas sus comunidades.
CREATE OR REPLACE FUNCTION user_active_activity_count(p_user_id UUID)
RETURNS INTEGER
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COUNT(*)::INTEGER FROM community_events
   WHERE creator_id = p_user_id
     AND cancelled_at IS NULL
     AND COALESCE(ends_at, event_date) > NOW();
$$;

-- Promociones gratis en marcha de una cuenta (sin contar p_exclude: al
-- renovar no se cuenta el propio evento).
CREATE OR REPLACE FUNCTION free_promo_active_count(p_user UUID, p_exclude UUID DEFAULT NULL)
RETURNS INTEGER
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COUNT(*)::INTEGER FROM community_events
   WHERE creator_id = p_user
     AND promotion_plan IN ('premium', 'ultra')
     AND cancelled_at IS NULL
     AND event_date > NOW()
     AND COALESCE(notification_sent_count, 0) < COALESCE(notification_count, 0)
     AND id IS DISTINCT FROM p_exclude;
$$;

-- CREATE OR REPLACE conserva los permisos, pero por si la 135/136 no llegaron
-- a quitarlos: solo el servidor puede llamarlas.
DO $$
DECLARE f RECORD;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure AS sig
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname IN ('community_active_activity_count', 'user_active_activity_count', 'free_promo_active_count')
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f.sig);
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';

-- ── Opcional: borrar los datos de sorteos ───────────────────────────────
-- NO se ejecuta (está comentado). Si algún día quieres limpiar del todo,
-- haz antes una copia de seguridad, quita los comentarios y ejecútalo. Las
-- fotos de sorteos y premios que haya en Storage se borran aparte, desde el
-- panel de Storage.
--
-- DROP TABLE IF EXISTS raffle_entries, raffle_draw_secrets, raffle_banner_targets,
--   community_raffle_likes, community_raffle_prizes, community_raffles CASCADE;
-- NOTIFY pgrst, 'reload schema';
