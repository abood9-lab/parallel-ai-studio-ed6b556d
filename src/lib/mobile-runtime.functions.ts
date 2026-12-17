import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { IDLE_RUNTIME, type RuntimeStatus } from "@/lib/mobile-runtime";

/** Runs the project's real Expo source on its cloud machine: start, follow, refresh files, stop. */
export const mobileRuntime = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      projectId: z.string().min(1).max(150),
      action: z.enum(["start", "status", "sync", "stop"]),
      paths: z.array(z.string().min(1).max(500)).max(400).optional(),
    }),
  )
  .handler(async ({ data, context }): Promise<RuntimeStatus> => {
    const { data: project, error } = await context.supabase
      .from("projects")
      .select("id,sandbox_id")
      .eq("id", data.projectId)
      .eq("owner_id", context.userId)
      .maybeSingle();
    if (error || !project) throw new Error("Project not found or access denied");

    const daytona = await import("@/lib/daytona.server");
    const runtime = await import("@/lib/mobile-runtime.server");
    const saveState = (fields: { sandbox_id?: string | null; sandbox_status: string }) =>
      context.supabase.from("projects").update(fields).eq("id", project.id).eq("owner_id", context.userId);

    try {
      let id = project.sandbox_id;
      let sandbox: { id: string; state: string } | null = null;
      if (id) {
        try {
          sandbox = await daytona.getSandbox(id);
        } catch (lookupError) {
          if (lookupError instanceof Error && /\(404\)/.test(lookupError.message)) {
            await saveState({ sandbox_id: null, sandbox_status: "none" });
            id = null;
          } else throw lookupError;
        }
      }

      if (data.action !== "start") {
        if (!id || !sandbox || sandbox.state !== "started") return IDLE_RUNTIME;
        if (data.action === "stop") {
          await runtime.stopExpo(id);
          return IDLE_RUNTIME;
        }
      }

      if (data.action === "start") {
        if (!id || !sandbox) {
          sandbox = await daytona.createSandbox(project.id, context.userId);
          id = sandbox.id;
          const { error: saveError } = await saveState({ sandbox_id: id, sandbox_status: sandbox.state });
          if (saveError) {
            await daytona.daytonaRequest(`/sandbox/${encodeURIComponent(id)}`, "DELETE");
            throw new Error("Could not attach the cloud machine to this project");
          }
        } else if (["stopped", "archived"].includes(sandbox.state)) {
          await daytona.daytonaRequest(`/sandbox/${encodeURIComponent(id)}/start`, "POST");
          sandbox = await daytona.getSandbox(id);
        }
        // The machine needs a moment to boot; the client simply asks again.
        if (sandbox.state !== "started")
          return { ...IDLE_RUNTIME, state: "booting", phase: "Waking the cloud machine…" };
      }
      if (!id) return IDLE_RUNTIME;

      if (data.action === "start" || data.action === "sync") {
        const { data: files, error: filesError } = await context.supabase
          .from("project_files")
          .select("relative_path,content")
          .eq("project_id", project.id)
          .eq("owner_id", context.userId);
        if (filesError) throw new Error("Could not read project files");
        const { normalizeFilePath } = await import("@/lib/workspace-tools");
        const wanted = data.action === "sync" && data.paths ? new Set(data.paths) : null;
        await daytona.uploadFiles(
          id,
          (files ?? [])
            .map((file) => ({ path: normalizeFilePath(file.relative_path), content: file.content }))
            .filter((file) => !wanted || wanted.has(file.path)),
        );
        if (data.action === "start") {
          await runtime.startExpo(id);
          return { ...IDLE_RUNTIME, state: "starting", phase: "Installing packages…" };
        }
      }
      return await runtime.expoStatus(id);
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : "The cloud runtime failed";
      console.error("mobile runtime failed:", message);
      if (/not connected/i.test(message))
        return {
          ...IDLE_RUNTIME,
          state: "unavailable",
          phase: "The cloud runtime is not connected to this site yet.",
        };
      return { ...IDLE_RUNTIME, state: "failed", phase: message.slice(0, 200) };
    }
  });
