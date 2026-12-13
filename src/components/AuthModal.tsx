import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { X, Loader2, ShieldCheck } from "lucide-react";
import { lovable } from "@/integrations/lovable-client";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/BrandLogo";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function AuthModal({ isOpen, onClose, onSuccess }: AuthModalProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const start = (kind: "signin" | "signup") => {
    setError(null);
    setBusy(true);
    const options = {
      callbackURL: window.location.pathname + window.location.search,
      errorCallbackURL: "/auth",
      locale: "en",
    };
    void (kind === "signup" ? lovable.auth.signUp(options) : lovable.auth.signIn(options))
      .then(({ error: failure }) => {
        if (failure) {
          setError(failure.message || "Sign-in did not complete. Please try again.");
          return;
        }
        void router.invalidate();
        onSuccess();
      })
      .finally(() => setBusy(false));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-5">
          <BrandLogo />
          <h2 className="mt-4 text-xl font-bold text-foreground">Sign in to continue</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Your prompt is saved and will open immediately after sign-in.
          </p>
        </div>

        {error && (
          <p role="alert" className="mb-3 rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        )}

        <div className="space-y-2.5">
          <Button type="button" disabled={busy} className="h-11 w-full" onClick={() => start("signin")}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Sign in
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            className="h-11 w-full"
            onClick={() => start("signup")}
          >
            Create an account
          </Button>
        </div>

        <p className="mt-4 flex items-start gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" />
          Continue with Google, Lovable or a one-time email code on the next secure screen.
        </p>
      </div>
    </div>
  );
}
