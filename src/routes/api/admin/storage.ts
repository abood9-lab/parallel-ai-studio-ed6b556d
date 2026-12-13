import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/admin/storage")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { authenticateApiRequest } = await import("@/lib/request-auth.server");
        const caller = await authenticateApiRequest(request);
        if (!caller) {
          return Response.json({ error: "Authentication required" }, { status: 401 });
        }
        const userClient = caller.client;
        const userRes = { user: { id: caller.userId } };

        const { data: isAdmin } = await userClient.rpc("has_role", {
          _user_id: userRes.user.id,
          _role: "admin",
        });

        if (!isAdmin) {
          return Response.json({ error: "Administrator access required" }, { status: 403 });
        }

        const [projectsRes, sessionsRes] = await Promise.all([
          userClient
            .from("projects")
            .select(
              "id, owner_id, name, volume_name, volume_subpath, sandbox_id, sandbox_status, total_files, total_bytes, updated_at",
            )
            .order("updated_at", { ascending: false })
            .limit(50),
          userClient
            .from("workspace_sessions")
            .select("id, project_id, owner_id, sandbox_id, status, last_heartbeat_at")
            .eq("status", "active")
            .order("last_heartbeat_at", { ascending: false })
            .limit(50),
        ]);

        const daytonaConfigured = Boolean((process.env["UDC_DAYTONA_API_KEY"] ?? process.env["DAYTONA_API_KEY"])?.trim());
        const cloudinaryUrl = process.env["CLOUDINARY_URL"]?.trim();
        const cloudinaryCloudName = process.env["CLOUDINARY_CLOUD_NAME"]?.trim() || null;

        return Response.json(
          {
            ok: true,
            daytona: {
              configured: daytonaConfigured,
              volumeName: "whiterchat-volume",
              status: daytonaConfigured ? "connected" : "credentials_pending",
            },
            cloudinary: {
              configured: Boolean(cloudinaryUrl || cloudinaryCloudName),
              cloudName: cloudinaryCloudName,
            },
            projects: projectsRes.data ?? [],
            activeSessions: sessionsRes.data ?? [],
          },
          { headers: { "Cache-Control": "no-store" } },
        );
      },
    },
  },
});
