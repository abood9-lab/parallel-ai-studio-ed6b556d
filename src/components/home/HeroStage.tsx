import { useState } from "react";
import {
  Bell,
  Check,
  CheckCircle2,
  Dumbbell,
  Droplets,
  BookOpen,
  Flame,
  Home,
  Loader2,
  Moon,
  Package,
  Plus,
  RotateCw,
  Smartphone,
  Sparkles,
  BarChart3,
  User,
  Lock,
} from "lucide-react";
import {
  PhoneSimulator,
  getPhoneModel,
  phoneOuterSize,
  type PhoneModelId,
} from "@/components/workbench/PhoneSimulator";

const HABITS = [
  { id: "water", label: "Drink 2L of water", meta: "6 of 8 glasses", icon: Droplets },
  { id: "move", label: "Morning workout", meta: "25 min · strength", icon: Dumbbell },
  { id: "read", label: "Read 20 pages", meta: "Atomic Habits", icon: BookOpen },
  { id: "sleep", label: "In bed by 23:00", meta: "Wind-down at 22:30", icon: Moon },
] as const;

/** A small working app shown inside the phone, so visitors can tap a real screen. */
function DemoHabitApp() {
  const [done, setDone] = useState<readonly string[]>(["water", "move"]);
  const progress = done.length / HABITS.length;
  const ring = 2 * Math.PI * 44;

  return (
    <div className="flex size-full flex-col bg-background text-foreground" dir="ltr">
      <div className="flex items-center justify-between px-5 pt-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
            Today
          </p>
          <p className="text-[26px] font-bold leading-tight tracking-tight">Your habits</p>
        </div>
        <span className="flex size-10 items-center justify-center rounded-full bg-secondary text-muted-foreground">
          <Bell className="size-[18px]" />
        </span>
      </div>

      <div className="mx-5 mt-4 flex items-center gap-4 rounded-3xl bg-primary p-4 text-primary-foreground">
        <svg viewBox="0 0 100 100" className="size-[92px] shrink-0 -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeWidth="9" opacity="0.22" />
          <circle
            cx="50"
            cy="50"
            r="44"
            fill="none"
            stroke="currentColor"
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={ring}
            strokeDashoffset={ring * (1 - progress)}
            style={{ transition: "stroke-dashoffset 0.5s ease" }}
          />
        </svg>
        <div className="min-w-0">
          <p className="text-[34px] font-bold leading-none tabular-nums">
            {Math.round(progress * 100)}%
          </p>
          <p className="mt-1 text-[13px] opacity-85">
            {done.length} of {HABITS.length} done today
          </p>
          <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-primary-foreground/15 px-2.5 py-1 text-[11px] font-semibold">
            <Flame className="size-3" /> 12 day streak
          </p>
        </div>
      </div>

      <div className="mt-4 flex-1 space-y-2.5 overflow-hidden px-5">
        {HABITS.map(({ id, label, meta, icon: Icon }) => {
          const checked = done.includes(id);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={checked}
              onClick={() =>
                setDone((current) =>
                  current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
                )
              }
              className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-card p-3 text-left transition-colors hover:bg-secondary"
            >
              <span className="flex size-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <Icon className="size-[18px]" />
              </span>
              <span className="min-w-0">
                <span
                  className={`block truncate text-[15px] font-semibold ${checked ? "text-muted-foreground line-through" : ""}`}
                >
                  {label}
                </span>
                <span className="block truncate text-[12px] text-muted-foreground">{meta}</span>
              </span>
              <span
                className={`flex size-7 items-center justify-center rounded-full border-2 transition-colors ${checked ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}
              >
                {checked && <Check className="size-4" strokeWidth={3} />}
              </span>
            </button>
          );
        })}
      </div>

      <div className="relative mt-2 grid grid-cols-4 border-t border-border bg-card px-3 py-2.5 text-[10px] font-medium text-muted-foreground">
        {(
          [
            [Home, "Today", true],
            [BarChart3, "Stats", false],
            [Sparkles, "Coach", false],
            [User, "Profile", false],
          ] as const
        ).map(([Icon, label, active]) => (
          <span
            key={label}
            className={`flex flex-col items-center gap-1 ${active ? "text-primary" : ""}`}
          >
            <Icon className="size-5" />
            {label}
          </span>
        ))}
        <span className="absolute -top-6 right-5 flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-glow">
          <Plus className="size-5" />
        </span>
      </div>
    </div>
  );
}

/** A live phone at a fixed scale. The app inside stays fully interactive. */
export function DemoPhone({ model, scale }: { model: PhoneModelId; scale: number }) {
  const phone = getPhoneModel(model);
  const outer = phoneOuterSize(phone, false);
  return (
    <div
      className="sim-themed shrink-0"
      style={{ width: outer.width * scale, height: outer.height * scale }}
    >
      <div
        className="origin-top-left"
        style={{ width: outer.width, height: outer.height, transform: `scale(${scale})` }}
      >
        <PhoneSimulator model={phone}>
          <DemoHabitApp />
        </PhoneSimulator>
      </div>
    </div>
  );
}

const STEPS = [
  ["Planned 4 screens and navigation", true],
  ["Wrote SwiftUI views and models", true],
  ["Ran unit tests · 14 passed", true],
  ["Launching in the phone simulator", false],
] as const;

export function HeroStage() {
  return (
    <div className="relative mx-auto mt-16 grid max-w-6xl items-center gap-8 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
      <div className="hidden space-y-4 lg:block">
        <div className="codzer-glass p-4">
          <p className="codzer-eyebrow">YOU</p>
          <p className="mt-2 text-sm leading-relaxed">
            Build a habit tracker for iPhone with daily streaks, a progress ring and reminders.
          </p>
        </div>
        <div className="codzer-glass p-4">
          <p className="codzer-eyebrow flex items-center gap-2">
            <Sparkles className="size-3 text-primary" /> CODZER
          </p>
          <ul className="mt-3 space-y-2.5 text-sm">
            {STEPS.map(([text, finished]) => (
              <li key={text} className="flex items-center gap-2.5">
                {finished ? (
                  <CheckCircle2 className="size-4 shrink-0 text-success" />
                ) : (
                  <Loader2 className="size-4 shrink-0 animate-spin text-primary" />
                )}
                <span className={finished ? "text-muted-foreground" : "font-medium"}>{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="relative mx-auto">
        <div aria-hidden className="codzer-phone-glow" />
        <div className="codzer-float relative">
          <DemoPhone model="iphone-15-pro" scale={0.74} />
        </div>
        <p className="mt-5 text-center text-xs text-muted-foreground">
          This phone is live — tap a habit, or press the side button.
        </p>
      </div>

      <div className="hidden space-y-4 lg:block">
        <div className="codzer-glass overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
            <span>HabitRow.swift</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-success" /> saved
            </span>
          </div>
          <pre className="overflow-hidden p-4 font-mono text-[11.5px] leading-6 text-muted-foreground" dir="ltr">
            <code>
              <span className="text-primary">struct</span>{" "}
              <span className="text-foreground">HabitRow</span>: View {"{\n"}
              {"  "}
              <span className="text-primary">@Binding var</span> habit: Habit{"\n\n"}
              {"  "}
              <span className="text-primary">var</span> body: <span className="text-primary">some</span>{" "}
              View {"{\n"}
              {"    "}HStack {"{\n"}
              {"      "}Label(habit.title,{"\n"}
              {"        "}systemImage: habit.icon){"\n"}
              {"      "}Spacer(){"\n"}
              {"      "}CheckToggle($habit.done){"\n"}
              {"    }\n  }\n}"}
            </code>
          </pre>
        </div>
        <div className="codzer-glass grid grid-cols-3 divide-x divide-border text-center">
          {(
            [
              [Smartphone, "4 devices"],
              [RotateCw, "Rotate"],
              [Lock, "Lock & wake"],
            ] as const
          ).map(([Icon, label]) => (
            <div key={label} className="px-2 py-3.5">
              <Icon className="mx-auto size-4 text-primary" />
              <p className="mt-1.5 text-[11px] font-medium text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>
        <div className="codzer-glass flex items-center gap-3 p-4">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <Package className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">Installable builds</p>
            <p className="truncate text-xs text-muted-foreground">
              Android APK and desktop installers from the Build tab
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The simulator, explained: what people get when they build a phone app. */
export function SimulatorSection() {
  return (
    <section className="codzer-section">
      <div className="codzer-sim-feature">
        <div className="min-w-0">
          <span className="codzer-eyebrow">THE PHONE SIMULATOR</span>
          <h2>
            Your app, in a phone
            <br />
            <span className="text-gradient">you can actually hold.</span>
          </h2>
          <p>
            Choose Flutter, Android or iPhone and the preview becomes a real device: metal frame,
            camera cut-out, live status bar and home indicator, running your screens as you build.
          </p>
          <ul className="mt-7 grid gap-3 text-sm sm:grid-cols-2">
            {[
              "iPhone 15 Pro, Pro Max, Pixel 8 and Galaxy S24",
              "Portrait and landscape with one tap",
              "Working side button to lock and wake",
              "Light and dark system appearance",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                <span className="text-muted-foreground">{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative mx-auto">
          <div aria-hidden className="codzer-phone-glow" />
          <div className="relative">
            <DemoPhone model="pixel-8" scale={0.6} />
          </div>
        </div>
      </div>
    </section>
  );
}
