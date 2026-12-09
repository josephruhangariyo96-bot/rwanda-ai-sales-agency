
-- Role lookup is only needed for the signed-in caller. Avoid SECURITY DEFINER
-- privilege escalation and prevent checking another user's role.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO ''
AS $function$
  SELECT _user_id = (SELECT auth.uid())
     AND EXISTS (
       SELECT 1
       FROM public.user_roles
       WHERE user_id = (SELECT auth.uid())
         AND role = _role
     )
$function$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
NOTIFY pgrst, 'reload schema';
