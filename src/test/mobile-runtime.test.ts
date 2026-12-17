import { describe, expect, it } from "vitest";
import { changedPaths, needsReinstall, runtimePhase } from "@/lib/mobile-runtime";
import { inferAppPlatform, platformSystemPrompt } from "@/lib/app-platforms";
import { makeWorkspaceFile } from "@/lib/workspace-tools";

describe("phone runtime", () => {
  it("sends only edited files to the running app", () => {
    expect(changedPaths({ "App.tsx": "a", "index.ts": "b" }, { "App.tsx": "a2", "index.ts": "b", "src/x.ts": "c" })).toEqual([
      "App.tsx",
      "src/x.ts",
    ]);
  });

  it("restarts with a fresh install only when the manifest changes", () => {
    expect(needsReinstall(["App.tsx"])).toBe(false);
    expect(needsReinstall(["src/a.ts", "package.json"])).toBe(true);
  });

  it("reports the latest step of the start-up", () => {
    expect(runtimePhase("")).toBe("Preparing the cloud machine…");
    expect(runtimePhase("CODZER: installing packages\n")).toBe("Installing packages…");
    expect(runtimePhase("CODZER: installing packages\nCODZER: starting Metro\n")).toBe("Starting the app server…");
  });

  it("reopens a saved Expo project as Expo and asks the AI for a real Expo project", () => {
    const files = Object.fromEntries(
      [makeWorkspaceFile("package.json", '{"dependencies":{"expo":"~58.0.0"}}'), makeWorkspaceFile("App.tsx", "")].map(
        (file) => [file.path, file],
      ),
    );
    expect(inferAppPlatform(files)).toBe("expo");
    const prompt = platformSystemPrompt("expo");
    expect(prompt).toContain("registerRootComponent");
    expect(prompt).toContain("index.html as the FIRST file");
  });
});
