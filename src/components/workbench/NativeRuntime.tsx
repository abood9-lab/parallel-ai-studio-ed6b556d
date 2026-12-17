import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { QRCodeSVG } from "qrcode.react";
import { Check, Loader2, Play, QrCode, RotateCw, Sparkles, Square, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { mobileRuntime } from "@/lib/mobile-runtime.functions";
import {
  IDLE_RUNTIME,
  RUNTIME_TARGETS,
  changedPaths,
  needsReinstall,
  type RuntimeStatus,
} from "@/lib/mobile-runtime";
import type { WorkspaceFile } from "@/lib/types";

const RUNTIME_SANDBOX = "allow-scripts allow-same-origin allow-forms allow-modals allow-popups";

export interface NativeRuntime {
  status: RuntimeStatus;
  busy: boolean;
  frameKey: number;
  start: () => void;
  stop: () => void;
  reload: () => void;
}

const snapshot = (files: Record<string, WorkspaceFile>) =>
  Object.fromEntries(Object.values(files).map((file) => [file.path, file.content]));

/** Drives the project's real Expo app on the cloud runtime and keeps it in step with the files. */
export function useNativeRuntime({
  active,
  projectId,
  ensureProject,
  files,
  building,
}: {
  active: boolean;
  projectId: string;
  ensureProject: () => Promise<string>;
  files: Record<string, WorkspaceFile>;
  building: boolean;
}): NativeRuntime {
  const call = useServerFn(mobileRuntime);
  const [status, setStatus] = useState<RuntimeStatus>(IDLE_RUNTIME);
  const [busy, setBusy] = useState(false);
  const [frameKey, setFrameKey] = useState(0);
  const synced = useRef<Record<string, string>>({});
  const filesRef = useRef(files);
  filesRef.current = files;

  // A fresh address is signed on every check; keep the one already on screen so the app does not reload.
  const apply = useCallback((next: RuntimeStatus) => {
    setStatus((current) =>
      next.state === "running" && current.state === "running" && current.url
        ? { ...next, url: current.url, expoUrl: current.expoUrl }
        : next,
    );
  }, []);

  const run = useCallback(
    async (action: "start" | "status" | "stop" | "sync", paths?: string[]) => {
      try {
        const id = action === "status" || action === "stop" ? projectId : await ensureProject();
        if (!id) return;
        apply(await call({ data: { projectId: id, action, ...(paths ? { paths } : {}) } }));
      } catch (failure) {
        apply({
          ...IDLE_RUNTIME,
          state: "failed",
          phase: failure instanceof Error ? failure.message : "The app could not start",
        });
      }
    },
    [apply, call, ensureProject, projectId],
  );

  const start = useCallback(() => {
    setBusy(true);
    synced.current = snapshot(filesRef.current);
    setStatus({ ...IDLE_RUNTIME, state: "booting", phase: "Preparing the cloud machine…" });
    void run("start").finally(() => setBusy(false));
  }, [run]);

  const stop = useCallback(() => {
    setBusy(true);
    void run("stop").finally(() => setBusy(false));
  }, [run]);

  const reload = useCallback(() => {
    setStatus((current) => ({ ...current, url: "" }));
    setFrameKey((key) => key + 1);
    void run("status");
  }, [run]);

  // Pick up an app that is already running when the panel opens.
  useEffect(() => {
    if (active && projectId) void run("status");
  }, [active, projectId, run]);

  // Follow the runtime while it boots, installs and runs.
  const state = status.state;
  useEffect(() => {
    if (!active || busy) return;
    if (state !== "booting" && state !== "starting" && state !== "running") return;
    const timer = window.setTimeout(
      () => void run(state === "booting" ? "start" : "status"),
      state === "running" ? 25000 : 3500,
    );
    return () => window.clearTimeout(timer);
  }, [active, busy, state, status, run]);

  // Send edited files to the running app so it refreshes on the phone.
  useEffect(() => {
    if (!active || building || busy || state !== "running") return;
    const next = snapshot(files);
    const paths = changedPaths(synced.current, next);
    if (paths.length === 0) return;
    const timer = window.setTimeout(() => {
      synced.current = next;
      if (needsReinstall(paths)) start();
      else void run("sync", paths);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [active, building, busy, state, files, run, start]);

  return { status, busy, frameKey, start, stop, reload };
}

/** What the phone's screen shows in real-app mode: the running app, or where the runtime is. */
export function NativeRuntimeScreen({
  runtime,
  hasFiles,
  building,
  onFixErrors,
}: {
  runtime: NativeRuntime;
  hasFiles: boolean;
  building: boolean;
  onFixErrors?: (report: string) => void;
}) {
  const { status, busy } = runtime;
  if (status.state === "running" && status.url)
    return (
      <iframe
        key={runtime.frameKey}
        title="Real app running on the cloud runtime"
        data-testid="native-runtime-frame"
        sandbox={RUNTIME_SANDBOX}
        src={status.url}
        className="size-full border-0 bg-white"
      />
    );
  const working = busy || status.state === "booting" || status.state === "starting";
  const title =
    status.state === "unavailable"
      ? "Real app run is not connected"
      : status.state === "failed"
        ? "The app could not start"
        : working
          ? "Starting your real app…"
          : "Run the real app";
  const text =
    status.phase ||
    (hasFiles
      ? "Runs the React Native code from the Code tab on a cloud machine and opens it on this phone."
      : "Describe your phone app in the chat first, then run it here.");
  return (
    <div className="sim-boot" data-testid="native-runtime-status">
      <span className="sim-boot-mark">
        {working ? <Loader2 className="size-9 animate-spin" /> : <Sparkles className="size-9" />}
      </span>
      <p className="sim-boot-title">{title}</p>
      <p className="sim-boot-text">{text}</p>
      {working && <span className="sim-boot-bar" aria-hidden />}
      {!working && status.state !== "unavailable" && hasFiles && (
        <Button size="sm" className="mt-5" disabled={building} onClick={runtime.start}>
          <Play className="size-3.5" /> {status.state === "failed" ? "Try again" : "Run app"}
        </Button>
      )}
      {status.state === "failed" && onFixErrors && status.logs && (
        <Button
          size="sm"
          variant="secondary"
          className="mt-2"
          disabled={building}
          onClick={() => onFixErrors(`The Expo app failed to start:\n${status.logs.slice(-3000)}`)}
        >
          Fix with AI
        </Button>
      )}
    </div>
  );
}

/** Run, stop, reload and the Expo Go code, shown beside the phone controls. */
export function NativeRuntimeControls({ runtime, buttonClass }: { runtime: NativeRuntime; buttonClass: string }) {
  const { status, busy } = runtime;
  const running = status.state === "running";
  const working = busy || status.state === "booting" || status.state === "starting";
  return (
    <>
      <span
        className={`size-1.5 shrink-0 rounded-full ${running ? "bg-success" : working ? "animate-pulse bg-warning" : status.state === "failed" ? "bg-destructive" : "bg-muted-foreground/40"}`}
        title={status.phase || status.state}
      />
      {running || working ? (
        <button type="button" className={buttonClass} title="Stop app" aria-label="Stop app" onClick={runtime.stop}>
          <Square className="size-3" />
        </button>
      ) : (
        <button
          type="button"
          className={buttonClass}
          title="Run app"
          aria-label="Run app"
          disabled={status.state === "unavailable"}
          onClick={runtime.start}
        >
          <Play className="size-3.5" />
        </button>
      )}
      <button
        type="button"
        className={buttonClass}
        title="Reload app"
        aria-label="Reload app"
        disabled={!running}
        onClick={runtime.reload}
      >
        <RotateCw className="size-3.5" />
      </button>
      <Dialog>
        <DialogTrigger asChild>
          <button type="button" className={buttonClass} title="Open on your phone" aria-label="Open on your phone">
            <QrCode className="size-3.5" />
          </button>
        </DialogTrigger>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Open on your phone</DialogTitle>
            <DialogDescription>
              Install Expo Go, then scan this code with it (Android) or with the Camera app (iPhone).
            </DialogDescription>
          </DialogHeader>
          {running && status.expoUrl ? (
            <div className="flex flex-col items-center gap-3">
              <div className="rounded-xl bg-white p-3">
                <QRCodeSVG value={status.expoUrl} size={196} />
              </div>
              <code className="max-w-full truncate rounded bg-muted px-2 py-1 text-[11px]" dir="ltr">
                {status.expoUrl}
              </code>
            </div>
          ) : (
            <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
              Run the app first; the code appears as soon as it is running.
            </p>
          )}
          <ul className="space-y-1.5 text-xs">
            {RUNTIME_TARGETS.map((target) => (
              <li key={target.id} className="flex items-start gap-2">
                {target.available ? (
                  <Check className="mt-0.5 size-3.5 shrink-0 text-success" />
                ) : (
                  <X className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                )}
                <span>
                  <span className="font-medium text-foreground">{target.label}</span>
                  <span className="text-muted-foreground"> · {target.note}</span>
                </span>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
