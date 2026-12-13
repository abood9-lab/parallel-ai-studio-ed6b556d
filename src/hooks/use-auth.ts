import { useCallback, useEffect, useMemo, useState } from "react";
import { lovable } from "@/integrations/lovable-client";
import { supabase } from "@/integrations/supabase/client";
import { getCloudAccessToken } from "@/integrations/supabase/auth-factory";
import type { UserProfile } from "@/lib/types";

export interface AuthUser {
  id: string;
  email?: string;
  name?: string;
  image?: string | null;
}
export interface AuthSession {
  access_token: string;
  user: AuthUser;
}

export function useAuth() {
  const { data, isPending } = lovable.auth.useSession();
  const sessionUser = data?.user ?? null;
  const userId = sessionUser?.id ?? null;
  const email = sessionUser?.email;
  const name = sessionUser?.name;
  const image = sessionUser?.image;

  const user = useMemo<AuthUser | null>(
    () =>
      userId
        ? {
            id: userId,
            ...(email ? { email } : {}),
            ...(name ? { name } : {}),
            ...(image ? { image } : {}),
          }
        : null,
    [userId, email, name, image],
  );

  const [token, setToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [readyFor, setReadyFor] = useState<string | null>(null);

  const loadUserMeta = useCallback(async (id: string) => {
    const [profileRes, roleRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", id).maybeSingle(),
      supabase.rpc("has_role", { _user_id: id, _role: "admin" }),
    ]);
    if (profileRes.data) setProfile(profileRes.data as UserProfile);
    setIsAdmin(Boolean(roleRes.data));
  }, []);

  useEffect(() => {
    if (!userId) {
      setToken(null);
      setProfile(null);
      setIsAdmin(false);
      setReadyFor(null);
      return;
    }
    let cancelled = false;
    void Promise.all([
      getCloudAccessToken().then((value) => {
        if (!cancelled) setToken(value);
      }),
      loadUserMeta(userId),
    ])
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setReadyFor(userId);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, loadUserMeta]);

  const session = useMemo<AuthSession | null>(
    () => (user && token ? { access_token: token, user } : null),
    [user, token],
  );

  const refreshProfile = useCallback(async () => {
    if (userId) await loadUserMeta(userId);
  }, [loadUserMeta, userId]);

  const signOut = useCallback(async () => {
    const { error } = await lovable.auth.signOut({ callbackURL: "/" });
    if (error) throw new Error(error.message || "Could not sign out");
  }, []);

  const loading = isPending || (userId !== null && readyFor !== userId);
  return { session, user, profile, isAdmin, loading, refreshProfile, signOut };
}
