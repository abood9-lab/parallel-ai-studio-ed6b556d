DROP POLICY IF EXISTS "own profile insert" ON public.profiles;
REVOKE INSERT ON public.profiles FROM authenticated;