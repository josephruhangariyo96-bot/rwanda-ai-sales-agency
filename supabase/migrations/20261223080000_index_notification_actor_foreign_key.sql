-- Cover the optional actor foreign key used by notification audit/history queries.
CREATE INDEX IF NOT EXISTS user_notifications_actor_user_id_idx
  ON public.user_notifications (actor_user_id)
  WHERE actor_user_id IS NOT NULL;
