// Created by the Lovable Auth integration. Edit to tune SDK options; it is
// only re-created when deleted.
import { createAuthServer, type AuthServer } from "@lovable.dev/lovable-auth-js/server";

import { AUTH_SETUP } from "@/integrations/auth/setup";

let instance: AuthServer | null = null;

export function getAuth(): AuthServer {
  if (!instance) {
    instance = createAuthServer({
      setup: AUTH_SETUP,
      trustRequestOrigin: true,
      errorURL: "/auth",
      hooks: {
        session: {
          create: {
            // Every account needs its profile and base role before it can use the app, so a
            // failure here refuses the sign-in and it is retried on the next attempt.
            before: async ({ user }) => {
              const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
              const email = user.email ?? "";
              const { error } = await supabaseAdmin.from("profiles").upsert(
                {
                  id: user.id,
                  email,
                  display_name: user.name ?? email.split("@")[0] ?? "",
                  username: `user-${user.id.replace(/-/g, "").slice(0, 10)}`,
                  photo_url: user.image ?? "",
                },
                { onConflict: "id", ignoreDuplicates: true },
              );
              if (error) throw new Error("Could not prepare the user profile");
              const { error: roleError } = await supabaseAdmin
                .from("user_roles")
                .upsert(
                  { user_id: user.id, role: "user" },
                  { onConflict: "user_id,role", ignoreDuplicates: true },
                );
              if (roleError) throw new Error("Could not prepare the user role");
            },
          },
        },
      },
    });
  }
  return instance;
}
