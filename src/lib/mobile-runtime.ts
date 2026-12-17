/** Shared, client-safe description of the phone runtime: what the server reports and what can run where. */
export type RuntimeState = "idle" | "booting" | "starting" | "running" | "failed" | "unavailable";

export interface RuntimeStatus {
  state: RuntimeState;
  /** One plain sentence about what the runtime is doing right now. */
  phase: string;
  /** Tail of the Metro output. */
  logs: string;
  /** Address of the running app, shown inside the phone. */
  url: string;
  /** Address Expo Go opens when the QR code is scanned. */
  expoUrl: string;
}

export const IDLE_RUNTIME: RuntimeStatus = { state: "idle", phase: "", logs: "", url: "", expoUrl: "" };

export interface RuntimeTarget {
  id: "web" | "expo-go" | "android-emulator" | "ios-simulator";
  label: string;
  available: boolean;
  note: string;
}

/** Where a phone app can run from this workspace. Emulators are listed honestly as unavailable. */
export const RUNTIME_TARGETS: readonly RuntimeTarget[] = [
  { id: "web", label: "Phone in the preview", available: true, note: "The real React Native code, running live" },
  { id: "expo-go", label: "Your own phone", available: true, note: "Scan the QR code with Expo Go" },
  {
    id: "android-emulator",
    label: "Android emulator",
    available: false,
    note: "The cloud machine has no hardware virtualization",
  },
  { id: "ios-simulator", label: "iOS simulator", available: false, note: "Needs a Mac; use Expo Go on an iPhone" },
];

const PHASES: ReadonlyArray<[RegExp, string]> = [
  [/CODZER: starting Metro/, "Starting the app server…"],
  [/CODZER: aligning packages/, "Matching package versions…"],
  [/CODZER: installing packages/, "Installing packages…"],
];

/** Turns the runtime log into the short status line shown on the phone. */
export function runtimePhase(logs: string): string {
  for (const [pattern, text] of PHASES) if (pattern.test(logs)) return text;
  return "Preparing the cloud machine…";
}

/** Paths whose content differs from the last synced snapshot. */
export function changedPaths(previous: Record<string, string>, next: Record<string, string>): string[] {
  return Object.keys(next).filter((path) => previous[path] !== next[path]);
}

/** A changed manifest needs a fresh install, which only a restart performs. */
export const needsReinstall = (paths: readonly string[]) =>
  paths.some((path) => path === "package.json" || path === "app.json");
