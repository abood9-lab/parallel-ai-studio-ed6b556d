import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/**
 * Identifies the signed-in caller of a server route from their session cookie and returns a
 * database client that acts as them (row-level security applies). Null when signed out.
 */
export async function authenticateApiRequest(request: Request) {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return null;
  try {
    const { authenticateRequest } = await import("@/integrations/supabase/auth-factory.server");
    const caller = await authenticateRequest(request);
    if (!caller) return null;
    const client = createClient<Database>(url, key, {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
      global: {
        headers: { Authorization: `Bearer ${caller.accessToken}` },
        fetch: (input, init) => {
          const headers = new Headers(init?.headers);
          headers.set("apikey", key);
          return fetch(input, { ...init, headers });
        },
      },
    });
    return { client, token: caller.accessToken, userId: caller.userId };
  } catch {
    return null;
  }
}
