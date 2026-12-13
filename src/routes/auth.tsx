import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { BriefcaseBusiness, Code2, Loader2, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable-client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/BrandLogo";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>) => ({
    mode: search["mode"] === "signup" ? ("signup" as const) : ("signin" as const),
    ...(search["account"] === "business" ? { account: "business" as const } : {}),
    ...(typeof search["error"] === "string" ? { error: search["error"] } : {}),
    ...(typeof search["error_description"] === "string"
      ? { error_description: search["error_description"] }
      : {}),
  }),
  head: () => ({
    meta: [
      { title: "Sign In — Codzer" },
      { name: "description", content: "Sign in or create your Codzer AI workspace account." },
      { property: "og:title", content: "Sign In — Codzer" },
      {
        property: "og:description",
        content: "Sign in or create your Codzer AI workspace account.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { mode, account, error: errorCode, error_description: errorDescription } = Route.useSearch();
  const navigate = useNavigate();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const signup = mode === "signup";

  useEffect(() => {
    if (authLoading || !user) return;
    void (async () => {
      if (account === "business") {
        await supabase.from("profiles").update({ account_type: "business" }).eq("id", user.id);
        await navigate({ to: "/business", replace: true });
        return;
      }
      await navigate({ to: "/chat", replace: true });
    })();
  }, [authLoading, user, account, navigate]);

  const start = (kind: "signin" | "signup") => {
    setProblem(null);
    setBusy(true);
    const options = {
      callbackURL: account === "business" ? "/auth?account=business" : "/chat",
      errorCallbackURL: "/auth",
      locale: "en",
    };
    void (kind === "signup" ? lovable.auth.signUp(options) : lovable.auth.signIn(options))
      .then(({ error }) => {
        if (error) setProblem(error.message || "Sign-in did not complete. Please try again.");
        else void router.invalidate();
      })
      .finally(() => setBusy(false));
  };

  const failure =
    problem ??
    (errorCode
      ? errorCode === "access_denied"
        ? `Access to this account is limited.${errorDescription ? ` ${errorDescription}` : ""}`
        : `Sign-in did not complete.${errorDescription ? ` ${errorDescription}` : ""}`
      : null);

  return (
    <div className="grid min-h-screen grid-cols-1 bg-background lg:grid-cols-[minmax(420px,0.8fr)_1.2fr]">
      <div className="flex flex-col justify-between p-6 sm:p-12">
        <Link to="/">
          <BrandLogo showSub />
        </Link>

        <div className="mx-auto my-10 w-full max-w-sm">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {signup
              ? account === "business"
                ? "Create your business account"
                : "Create your workspace"
              : "Welcome back"}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Sign in to save chats, build apps, and access live previews.
          </p>

          {signup && (
            <fieldset className="mt-6">
              <legend className="text-xs font-medium text-muted-foreground">
                What brings you to Codzer?
              </legend>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={account !== "business"}
                  onClick={() =>
                    void navigate({ to: "/auth", search: { mode: "signup" }, replace: true })
                  }
                  className={`rounded-xl border p-3 text-left transition-colors ${account !== "business" ? "border-primary bg-primary/5" : "border-border hover:bg-secondary"}`}
                >
                  <Code2
                    className={`size-4 ${account !== "business" ? "text-primary" : "text-muted-foreground"}`}
                  />
                  <span className="mt-2 block text-xs font-semibold">I’m building</span>
                  <span className="mt-1 block text-[10px] text-muted-foreground">
                    Create and launch products
                  </span>
                </button>
                <button
                  type="button"
                  aria-pressed={account === "business"}
                  onClick={() =>
                    void navigate({
                      to: "/auth",
                      search: { mode: "signup", account: "business" },
                      replace: true,
                    })
                  }
                  className={`rounded-xl border p-3 text-left transition-colors ${account === "business" ? "border-primary bg-primary/5" : "border-border hover:bg-secondary"}`}
                >
                  <BriefcaseBusiness
                    className={`size-4 ${account === "business" ? "text-primary" : "text-muted-foreground"}`}
                  />
                  <span className="mt-2 block text-xs font-semibold">I’m investing</span>
                  <span className="mt-1 block text-[10px] text-muted-foreground">
                    Discover and meet founders
                  </span>
                </button>
              </div>
            </fieldset>
          )}

          {failure && (
            <p role="alert" className="mt-6 rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {failure}
            </p>
          )}

          <div className="mt-6 space-y-2.5">
            <Button
              type="button"
              disabled={busy}
              className="h-11 w-full"
              onClick={() => start(signup ? "signup" : "signin")}
            >
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {signup ? "Create account" : "Sign in"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              className="h-11 w-full"
              onClick={() => start(signup ? "signin" : "signup")}
            >
              {signup ? "I already have an account" : "Create an account"}
            </Button>
          </div>

          <p className="mt-5 flex items-start gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" />
            Continue with Google, Lovable or a one-time email code on the next secure screen.
          </p>
        </div>

        <p className="text-xs text-muted-foreground">
          Your account and projects are private to you.
        </p>
      </div>

      <div className="app-backdrop relative hidden flex-col justify-center overflow-hidden border-l border-border bg-canvas p-10 lg:flex">
        <div aria-hidden className="hero-aurora pointer-events-none absolute inset-0" />
        <div className="relative mx-auto w-full max-w-2xl space-y-7">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/80 px-3 py-1 text-xs text-muted-foreground backdrop-blur">
            <span className="size-1.5 animate-pulse rounded-full bg-success" /> Real build, real
            preview
          </span>
          <h2 className="text-4xl font-bold leading-[1.08] tracking-tight text-foreground xl:text-5xl">
            Describe it. <span className="text-gradient">Watch it get built.</span>
          </h2>
          <div className="overflow-hidden rounded-2xl border border-border shadow-elevated ring-1 ring-primary/20">
            <video
              src="/videos/build-demo.mp4"
              poster="/videos/build-demo.jpg"
              autoPlay
              muted
              loop
              playsInline
              aria-label="Demo: a prompt is sent, the AI writes the code and the site appears in the preview"
              className="block aspect-[1280/760] w-full bg-card object-cover"
            />
          </div>
          <div className="grid grid-cols-3 gap-3 text-xs text-muted-foreground">
            {[
              ["1", "Write a prompt"],
              ["2", "AI writes the code"],
              ["3", "See it in the preview"],
            ].map(([n, t]) => (
              <div key={n} className="rounded-xl border border-border bg-card/70 p-3 backdrop-blur">
                <span className="font-mono text-primary">0{n}</span>
                <p className="mt-1 font-medium text-foreground">{t}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
