import { z } from "zod";
import type { WorkspaceFile } from "@/lib/types";

export const APP_PLATFORM_IDS = ["web", "expo", "flutter", "android", "ios", "desktop", "other"] as const;

export type AppPlatform = (typeof APP_PLATFORM_IDS)[number];
export const appPlatformSchema = z.enum(APP_PLATFORM_IDS);

export interface AppPlatformDefinition {
  id: AppPlatform;
  label: string;
  shortLabel: string;
  description: string;
  stack: string;
  requiredFiles: readonly string[];
  verificationCommands: readonly string[];
  requiresMacOS?: boolean;
}

export const APP_PLATFORMS: readonly AppPlatformDefinition[] = [
  {
    id: "web",
    label: "Web application",
    shortLabel: "Web",
    description: "Websites and full-stack browser apps",
    stack: "HTML, CSS, JavaScript, TypeScript, React or the web stack the user requests",
    requiredFiles: ["index.html"],
    verificationCommands: ["Run the relevant build, typecheck and test commands"],
  },
  {
    id: "expo",
    label: "Expo · React Native",
    shortLabel: "Expo",
    description: "Real iPhone and Android apps that run live on a phone with Expo Go",
    stack: "Expo and React Native with TypeScript",
    requiredFiles: ["package.json", "app.json", "index.ts", "App.tsx", "README.md"],
    verificationCommands: ["npm install", "npx expo install --fix", "npx tsc --noEmit"],
  },
  {
    id: "flutter",
    label: "Flutter · Mobile & desktop",
    shortLabel: "Flutter",
    description: "Android, iPhone, Windows, macOS and Linux from one Dart codebase",
    stack:
      "Flutter and Dart with Material 3, unless the user requests another Flutter design system",
    requiredFiles: [
      "pubspec.yaml",
      "lib/main.dart",
      "test/widget_test.dart",
      "analysis_options.yaml",
      "README.md",
    ],
    verificationCommands: ["flutter pub get", "flutter analyze", "flutter test"],
  },
  {
    id: "android",
    label: "Android · Native",
    shortLabel: "Android",
    description: "Native Android apps with Kotlin and Jetpack Compose",
    stack: "Kotlin, Jetpack Compose, Material 3 and Gradle Kotlin DSL",
    requiredFiles: [
      "settings.gradle.kts",
      "build.gradle.kts",
      "app/build.gradle.kts",
      "app/src/main/AndroidManifest.xml",
      "README.md",
    ],
    verificationCommands: ["gradle test", "gradle assembleDebug"],
  },
  {
    id: "ios",
    label: "iPhone & iPad · Native",
    shortLabel: "iOS",
    description: "Native iOS and iPadOS apps with Swift and SwiftUI",
    stack: "Swift, SwiftUI and an XcodeGen project.yml for reproducible Xcode project generation",
    requiredFiles: ["project.yml", "Sources/", "Tests/", "README.md"],
    verificationCommands: [
      "Validate project structure and Swift tests; build with xcodebuild on macOS",
    ],
    requiresMacOS: true,
  },
  {
    id: "desktop",
    label: "Desktop application",
    shortLabel: "Desktop",
    description: "Windows, macOS and Linux apps",
    stack:
      "Electron with TypeScript by default; use Flutter, Tauri, .NET or another desktop stack when requested",
    requiredFiles: ["package.json", "src/", "README.md"],
    verificationCommands: ["npm install", "npm run build", "npm test"],
  },
  {
    id: "other",
    label: "Other programming language",
    shortLabel: "Other code",
    description: "Python, Go, Rust, Java, C#, C++, PHP, Ruby and more",
    stack:
      "Choose the language and framework named by the user; otherwise recommend a suitable option before implementing",
    requiredFiles: ["README.md", "Dependency manifest", "Automated tests"],
    verificationCommands: [
      "Install dependencies and run the language's formatter, static checks and tests",
    ],
  },
] as const;

export const PLATFORM_IDEAS: Record<AppPlatform, readonly string[]> = {
  web: [
    "SaaS landing page",
    "Restaurant booking site",
    "Personal portfolio",
    "Task manager dashboard",
  ],
  expo: [
    "Habit tracker for iPhone and Android",
    "Expense tracker app",
    "Workout timer app",
    "Recipe organizer app",
  ],
  flutter: [
    "Flutter expense tracker",
    "Flutter fitness app",
    "Flutter food delivery app",
    "Flutter notes app",
  ],
  android: [
    "Kotlin habit tracker",
    "Android inventory manager",
    "Android prayer timer",
    "Android study planner",
  ],
  ios: [
    "SwiftUI habit tracker",
    "iPhone recipe organizer",
    "iPad study planner",
    "SwiftUI expense tracker",
  ],
  desktop: [
    "Desktop invoice manager",
    "Markdown notes app",
    "Local file organizer",
    "Desktop time tracker",
  ],
  other: ["Python automation tool", "Go REST API", "Rust CLI organizer", "Java inventory system"],
};

/** What the Build tab produces for each platform it can compile. */
const NATIVE_BUILD_OUTPUT: Partial<Record<AppPlatform, string>> = {
  android: "an installable Android APK",
  flutter: "an installable Android APK",
  desktop: "Windows (.exe), macOS (.dmg) and Linux (AppImage) installers",
  ios: "an iPhone simulator build (a real-device IPA needs the user's Apple signing certificate, which is not available)",
};

/** Targets whose live preview runs inside the phone simulator. */
export const PHONE_SIMULATOR_PLATFORMS: readonly AppPlatform[] = [
  "expo",
  "flutter",
  "android",
  "ios",
];

/** Targets whose real source runs on the cloud runtime and opens on a phone with Expo Go. */
export const NATIVE_RUNTIME_PLATFORMS: readonly AppPlatform[] = ["expo"];

const PHONE_REQUEST_PATTERNS: ReadonlyArray<[AppPlatform, RegExp]> = [
  ["expo", /\b(?:expo|react[\s-]?native)\b/i],
  ["flutter", /\bflutter\b|فلاتر/i],
  ["ios", /\b(?:iphone|ios|swiftui)\b|[اآأ]يفون|ايفون|آي ?او ?اس/i],
  ["android", /\b(?:android|apk|kotlin)\b|[اأ]ندرويد/i],
  [
    "expo",
    /\b(?:mobile|phone|smartphone)\s+app(?:lication)?\b|\bapp\s+for\s+(?:mobile|phones?)\b|تطبيق\s+(?:لل|ال)?(?:هاتف|هواتف|تلفون|تليفون|موبايل|جوال|محمول)/i,
  ],
];

/**
 * Reads a phone-app request ("mobile app", "تطبيق تلفون", "Android app") so a workspace still on the
 * web target opens the phone simulator instead of drawing a fake phone inside a web page.
 */
export function detectPhonePlatform(request: string): AppPlatform | null {
  for (const [platform, pattern] of PHONE_REQUEST_PATTERNS) if (pattern.test(request)) return platform;
  return null;
}

export function getAppPlatform(id: AppPlatform): AppPlatformDefinition {
  return APP_PLATFORMS.find((platform) => platform.id === id) ?? APP_PLATFORMS[0]!;
}

export function isAppPlatform(value: unknown): value is AppPlatform {
  return typeof value === "string" && APP_PLATFORM_IDS.includes(value as AppPlatform);
}

/** Infers an existing project's target so reopening it never silently switches back to web. */
export function inferAppPlatform(files: Record<string, WorkspaceFile>): AppPlatform {
  const paths = Object.keys(files).map((path) => path.toLowerCase());
  if (
    Object.values(files).some(
      (file) =>
        (file.path.toLowerCase() === "package.json" && /"expo"\s*:/.test(file.content)) ||
        (file.path.toLowerCase() === "app.json" && /"expo"\s*:/.test(file.content)),
    )
  )
    return "expo";
  if (paths.some((path) => path === "pubspec.yaml" || path.endsWith(".dart"))) return "flutter";
  if (paths.some((path) => path.endsWith("androidmanifest.xml") || path.endsWith(".kt")))
    return "android";
  if (paths.some((path) => path.endsWith(".swift") || path === "project.yml")) return "ios";
  if (
    paths.some((path) => /(?:electron|tauri)/.test(path)) ||
    Object.values(files).some(
      (file) =>
        file.path.toLowerCase() === "package.json" &&
        /"(?:electron|electron-builder)"\s*:/.test(file.content),
    )
  )
    return "desktop";
  if (
    paths.some((path) => /\.(?:py|go|rs|java|cs|cpp|php|rb)$/.test(path)) &&
    !paths.includes("index.html")
  )
    return "other";
  return "web";
}

/** Model instructions are derived from the same target definitions used by the UI and tests. */
export function platformSystemPrompt(id: AppPlatform, sandboxConnected = true): string {
  const platform = getAppPlatform(id);
  const common = [
    `APPLICATION TARGET: ${platform.label}. ${platform.description}.`,
    `STACK: ${platform.stack}. The selected target is mandatory for generation and verification; do not substitute a web app for a native or Flutter request.`,
    "OUTPUT: create a complete, editable source project that can be downloaded as a ZIP. Include a README.md with exact setup, run and test commands. All source edits must be written with boltAction file tags; never rely on files that exist only inside Daytona.",
    `PROJECT ESSENTIALS: ${platform.requiredFiles.join(", ")}.`,
    sandboxConnected
      ? `VERIFICATION: ${platform.verificationCommands.join("; ")}. Use agentCommand tags for checks and repair failures before finishing. Do not claim a check passed unless its exit code is zero.`
      : `VERIFICATION: no command sandbox is connected to this workspace. Never emit agentCommand or shell actions and never claim a check ran; list these commands in README.md for the user instead: ${platform.verificationCommands.join("; ")}.`,
    "Never write binary files, signing certificates, store credentials or fabricated build artifacts as project files.",
  ];
  const buildable = NATIVE_BUILD_OUTPUT[id];
  if (buildable) {
    common.push(
      `INSTALLABLE BUILD: this app can compile the project into ${buildable} in the Build tab, which runs GitHub Actions in the user's own GitHub account and shows a screenshot of the built app. Write a project that compiles there without manual steps. When the user asks for an installable file, an APK, an installer or to build the app, finish the files and then end your reply with <nativeBuild/> on its own line to start that build. Say that the build has been started, never that it succeeded.`,
    );
  }

  if (id === "web") return common.join("\n");

  common.push(
    PHONE_SIMULATOR_PLATFORMS.includes(id)
      ? "PREVIEW: the live preview is a phone simulator that draws the device, status bar and home indicator itself. Write index.html as the FIRST file of the artifact, before any native source, so the app opens in the simulator immediately, and keep it self-contained in that one file (inline CSS and JavaScript, nothing that must be downloaded to render). That index.html runs inside it as a faithful, fully interactive simulation of the app: the same screens, navigation, sample data, states and platform look (Material 3 for Android and Flutter, iOS style for SwiftUI) as the native source, built with plain HTML, CSS and JavaScript for a 360-430px wide touch screen. Fill the whole viewport edge to edge, use touch-sized controls and screen transitions, and never draw a device frame, a status bar, browser chrome or a project guide inside it. Update it with every change to the native screens so the simulator always matches the Code tab; setup and run instructions belong only in README.md."
      : "PREVIEW: include a small index.html project guide, not a fake web version of the app. It should summarize the real features, chosen stack and run instructions. The live browser preview displays this guide while the Code tab contains the actual application.",
    "BACKEND: browser-only globals such as codzer, window.CODZER_SUPABASE and window.CODZER_* are unavailable in native apps. Use platform-appropriate SDKs or a documented server API, keep secrets off the device, and never emit cloudSchema for a non-web target.",
  );

  if (id === "expo") {
    common.push(
      "EXPO: besides the index.html simulation, write a real Expo project in TypeScript that runs unchanged on iPhone, Android and the web runtime: package.json, app.json, index.ts (registerRootComponent(App) from expo), App.tsx and screens under src/. Use only React Native components and Expo SDK modules, StyleSheet styles, safe-area handling and touch-sized controls; never use DOM elements, CSS files or browser-only APIs in the app source.",
      'EXPO PACKAGES: package.json sets "main": "index.ts", a "start" script running `expo start`, and these dependencies: "expo": "~58.0.0" plus react, react-dom, react-native, react-native-web, @expo/metro-runtime and every other Expo-managed package written with the version "*" — the runtime pins them to the versions that match the SDK with `npx expo install --fix`, so never guess their numbers. app.json needs expo.name, expo.slug, expo.version, expo.orientation and expo.web.bundler set to "metro". Do not add native folders (android/, ios/) or packages that need a custom native build, because the app must open in Expo Go.',
      "EXPO RUNTIME: the Preview tab can run this exact project on a cloud Metro server, show it inside the phone and give a QR code for Expo Go. Keep App.tsx importable at all times so a fast refresh never leaves a blank screen.",
    );
  } else if (id === "flutter") {
    common.push(
      "FLUTTER: use null-safe Dart, a responsive Material 3 interface, sensible screen navigation and at least one meaningful widget test. Support Android and iOS by default and add Windows, macOS or Linux when requested.",
      "If platform runner directories are not emitted, README.md must begin setup with `flutter create --platforms=android,ios .` (add the requested desktop platforms), which preserves lib/ and test/. Include this exact regeneration step rather than pretending runner files were generated.",
      "In Daytona, first check `command -v flutter`. If missing, install the stable Flutter SDK under $HOME/flutter and use `$HOME/flutter/bin/flutter`; run flutter config --no-analytics. If the Linux sandbox cannot produce an iOS build, say that iOS compilation requires macOS/Xcode and still run flutter analyze and flutter test.",
      "FLUTTER BUILD: the Build tab runs `flutter create --platforms=android` when there is no android folder, then `flutter build apk` on the stable channel. The pubspec name must be a valid Dart package name (lowercase letters, digits and underscores) and every dependency must support Android.",
    );
  } else if (id === "android") {
    common.push(
      "ANDROID: include real Kotlin source, resources, manifest, Gradle configuration and unit tests. Use version catalog or dependency versions that are mutually compatible. Do not invent a binary Gradle wrapper JAR; document generating it with `gradle wrapper` when no wrapper exists.",
      "ANDROID BUILD: the Build tab runs `gradle assembleDebug` with Gradle 8.11.1 and JDK 17. Use Android Gradle Plugin 8.7.x, Kotlin 2.0.x with the Compose compiler plugin, compileSdk 35 and minSdk 24 or higher; declare google() and mavenCentral() in both pluginManagement and dependencyResolutionManagement of settings.gradle.kts; put android.useAndroidX=true in gradle.properties; give the launcher activity android:exported=\"true\" and use only resources that exist in the project.",
    );
  } else if (id === "ios") {
    common.push(
      "IOS: include SwiftUI app and screen sources, test sources, project.yml and README commands for XcodeGen and xcodebuild. Daytona is Linux: validate what can be validated there, but never claim an iOS simulator or xcodebuild run succeeded without macOS/Xcode output.",
    );
  } else if (id === "desktop") {
    common.push(
      "DESKTOP: target Windows, macOS and Linux unless the user narrows the OS. Keep privileged Node APIs out of the renderer, use a preload bridge with context isolation, and include real tests. If Flutter desktop is explicitly requested, follow the Flutter file and verification rules instead of Electron.",
      "DESKTOP BUILD: the Build tab runs `npm install`, `npm run build` when that script exists, then electron-builder on Windows, macOS and Linux. package.json needs name, version, description, author, a `main` entry that exists after the build, and electron plus electron-builder in devDependencies. The `build` script only compiles sources and must not call electron-builder itself.",
    );
  } else {
    common.push(
      "GENERAL CODE: use an idiomatic project layout, dependency manifest, error handling, sample configuration without secrets, and meaningful automated tests for the chosen language. Ask through the normal planning flow only when the user's language choice is genuinely ambiguous.",
    );
  }

  return common.join("\n");
}
