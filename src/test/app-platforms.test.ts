import { describe, expect, it } from "vitest";
import {
  APP_PLATFORM_IDS,
  appPlatformSchema,
  detectPhonePlatform,
  getAppPlatform,
  inferAppPlatform,
  isAppPlatform,
  platformSystemPrompt,
} from "@/lib/app-platforms";
import { makeWorkspaceFile } from "@/lib/workspace-tools";

describe("application platforms", () => {
  it("supports web, Flutter, native mobile, desktop and general-purpose code", () => {
    expect(APP_PLATFORM_IDS).toEqual(["web", "expo", "flutter", "android", "ios", "desktop", "other"]);
  });

  it("validates platform values at the API boundary", () => {
    expect(appPlatformSchema.parse("flutter")).toBe("flutter");
    expect(appPlatformSchema.safeParse("playstation").success).toBe(false);
    expect(isAppPlatform("desktop")).toBe(true);
    expect(isAppPlatform("unknown")).toBe(false);
  });

  it("requires a real Dart project and Flutter verification commands", () => {
    const flutter = getAppPlatform("flutter");
    expect(flutter.requiredFiles).toEqual(
      expect.arrayContaining(["pubspec.yaml", "lib/main.dart", "test/widget_test.dart"]),
    );
    expect(flutter.verificationCommands).toEqual([
      "flutter pub get",
      "flutter analyze",
      "flutter test",
    ]);
    expect(platformSystemPrompt("flutter")).toContain("flutter create --platforms=android,ios .");
  });

  it("does not pretend Linux Daytona can compile an iOS app", () => {
    expect(getAppPlatform("ios").requiresMacOS).toBe(true);
    expect(platformSystemPrompt("ios")).toContain(
      "never claim an iOS simulator or xcodebuild run succeeded",
    );
  });

  it("infers a saved Electron project as desktop even with a web preview guide", () => {
    const files = Object.fromEntries(
      [
        makeWorkspaceFile("package.json", '{"devDependencies":{"electron":"^40.0.0"}}'),
        makeWorkspaceFile("index.html", "<h1>Desktop project guide</h1>"),
      ].map((file) => [file.path, file]),
    );
    expect(inferAppPlatform(files)).toBe("desktop");
  });

  it("infers Flutter when a saved Dart project is reopened", () => {
    const files = Object.fromEntries(
      [
        makeWorkspaceFile("pubspec.yaml", "name: demo"),
        makeWorkspaceFile("lib/main.dart", "void main() {}"),
      ].map((file) => [file.path, file]),
    );
    expect(inferAppPlatform(files)).toBe("flutter");
  });

  it("asks phone targets for an interactive app that runs in the phone simulator", () => {
    for (const id of ["flutter", "android", "ios"] as const) {
      const prompt = platformSystemPrompt(id);
      expect(prompt).toContain("phone simulator");
      expect(prompt).not.toContain("project guide, not a fake web version");
    }
    expect(platformSystemPrompt("desktop")).toContain("project guide, not a fake web version");
    expect(platformSystemPrompt("web")).not.toContain("phone simulator");
  });

  it("opens the phone simulator when the request asks for a phone app", () => {
    expect(detectPhonePlatform("اعملي تطبيق تلفون")).toBe("expo");
    expect(detectPhonePlatform("Build me a mobile app for tracking water")).toBe("expo");
    expect(detectPhonePlatform("a React Native app")).toBe("expo");
    expect(detectPhonePlatform("اعمل تطبيق فلاتر")).toBe("flutter");
    expect(detectPhonePlatform("خلص ابنيلي تطبيق iphone")).toBe("ios");
    expect(detectPhonePlatform("اعمل تطبيق اندرويد للمطعم")).toBe("android");
    expect(detectPhonePlatform("Build a landing page for my bakery")).toBeNull();
  });

  it("writes the phone screens first and runs no commands without a connected sandbox", () => {
    expect(platformSystemPrompt("ios")).toContain("index.html as the FIRST file");
    expect(platformSystemPrompt("ios", false)).toContain("Never emit agentCommand");
    expect(platformSystemPrompt("ios", true)).toContain("Use agentCommand tags for checks");
  });
});
