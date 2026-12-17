import {
  WORKSPACE_DIR,
  daytonaRequest,
  isTrustedDaytonaHost,
  runCommand,
  startCommand,
} from "@/lib/daytona.server";
import { runtimePhase, type RuntimeStatus } from "@/lib/mobile-runtime";

const EXPO_PORT = 8081;
const JOB = "codzerexporuntime";
const JOB_FILE = `/tmp/whiterchat-jobs/${JOB}`;
const ENVS = { EXPO_NO_TELEMETRY: "1", BROWSER: "none" };

// Installs only when the manifest changed, pins Expo-managed packages to the SDK, then serves the app.
const START_SCRIPT = [
  `[ -f package.json ] || { echo "CODZER: package.json is missing, so there is no Expo project to run"; exit 2; }`,
  `if ! cmp -s package.json node_modules/.codzer-package.json; then`,
  `  echo "CODZER: installing packages"`,
  `  npm install --no-audit --no-fund --legacy-peer-deps --loglevel=error || exit 3`,
  `  echo "CODZER: aligning packages"`,
  `  npx --yes expo install --fix -- --legacy-peer-deps || true`,
  `  node -e "require.resolve('react-native-web/package.json');require.resolve('react-dom/package.json');require.resolve('@expo/metro-runtime/package.json')" 2>/dev/null || npx --yes expo install react-native-web react-dom @expo/metro-runtime -- --legacy-peer-deps || exit 4`,
  `  cp package.json node_modules/.codzer-package.json`,
  `fi`,
  `echo "CODZER: starting Metro"`,
  `npx expo start --port ${EXPO_PORT}`,
].join("\n");

const STOP_SCRIPT = `pkill -f "expo start" 2>/dev/null; sleep 1; rm -f ${JOB_FILE}.exit ${JOB_FILE}.log; true`;

export async function stopExpo(id: string) {
  await runCommand(id, STOP_SCRIPT, WORKSPACE_DIR, {});
}

export async function startExpo(id: string) {
  await stopExpo(id);
  await startCommand(id, JOB, START_SCRIPT, WORKSPACE_DIR, ENVS);
}

async function appUrl(id: string): Promise<URL> {
  const signed = await daytonaRequest(
    `/sandbox/${encodeURIComponent(id)}/ports/${EXPO_PORT}/signed-preview-url?expiresInSeconds=3600`,
  );
  if (!signed || typeof signed !== "object" || !("url" in signed) || typeof signed.url !== "string")
    throw new Error("The app address is unavailable");
  const url = new URL(signed.url);
  if (url.protocol !== "https:" || !isTrustedDaytonaHost(url.hostname))
    throw new Error("Untrusted app address");
  return url;
}

export async function expoStatus(id: string): Promise<RuntimeStatus> {
  const probe = await runCommand(
    id,
    [
      `curl -s -m 3 http://localhost:${EXPO_PORT}/status`,
      `echo; echo ---LOG---`,
      `tail -c 8000 ${JOB_FILE}.log 2>/dev/null`,
      `echo; echo ---EXIT---`,
      `cat ${JOB_FILE}.exit 2>/dev/null`,
    ].join("\n"),
    WORKSPACE_DIR,
    {},
  );
  const [head = "", rest = ""] = probe.output.split("\n---LOG---\n");
  const [logs = "", exit = ""] = rest.split("\n---EXIT---");
  const tail = logs.trim();
  if (head.includes("packager-status:running")) {
    const url = await appUrl(id);
    return {
      state: "running",
      phase: "Running",
      logs: tail,
      url: url.toString(),
      expoUrl: `exps://${url.host}`,
    };
  }
  if (exit.trim())
    return {
      state: "failed",
      phase: tail
        .split("\n")
        .filter((line: string) => line.startsWith("CODZER:"))
        .at(-1)
        ?.slice(8) ?? "The app server stopped",
      logs: tail,
      url: "",
      expoUrl: "",
    };
  if (!tail) return { state: "idle", phase: "", logs: "", url: "", expoUrl: "" };
  return { state: "starting", phase: runtimePhase(tail), logs: tail, url: "", expoUrl: "" };
}
