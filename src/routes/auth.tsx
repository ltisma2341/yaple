import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { AppearanceSettings } from "@/components/AppearanceSettings";
import { Page, PageHeader } from "@/components/AppShell";
import { PremiumBadge } from "@/components/PremiumBadge";
import { useAccount } from "@/hooks/use-account";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { signOut, useAuth } from "@/lib/auth";

const TITLE = "Sign in — Yaple";
const DESCRIPTION =
  "Sign in or create a free Yaple account to play Speed Rush and keep your results on every device.";
const RETURN_TO = ["/", "/speed", "/daily-speed", "/premium", "/history", "/leaderboard"] as const;
type ReturnTo = (typeof RETURN_TO)[number];

export const Route = createFileRoute("/auth")({
  validateSearch: (search): { redirect?: ReturnTo } => {
    const target = RETURN_TO.find((path) => path === search["redirect"]);
    return target ? { redirect: target } : {};
  },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Auth,
});

function Auth() {
  const auth = useAuth();
  const account = useAccount();
  const { redirect } = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  // After signing in from a "sign in to play" prompt, go back to that page.
  useEffect(() => {
    if (auth.status === "signedIn" && redirect) void navigate({ to: redirect, replace: true });
  }, [auth.status, redirect, navigate]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    if (mode === "signUp") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) setMessage({ text: error.message, error: true });
      else if (!data.session)
        setMessage({
          text: "Check your email and open the link to confirm your account.",
          error: false,
        });
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMessage({ text: error.message, error: true });
    }
    setBusy(false);
  };

  const onForgot = async () => {
    setMessage(null);
    if (!email) {
      setMessage({ text: "Enter your email first, then choose Forgot password.", error: true });
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    setMessage(
      error
        ? { text: error.message, error: true }
        : {
            text: "If that email has an account, a link to set a new password is on its way.",
            error: false,
          },
    );
  };

  const onGoogle = async () => {
    setMessage(null);
    if (redirect) window.sessionStorage.setItem("yaple:return-to", redirect);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) setMessage({ text: "Google sign-in didn't finish. Try again.", error: true });
  };

  if (auth.status === "signedIn") {
    return (
      <Page>
        <PageHeader eyebrow="Account" title="You're signed in">
          {auth.user?.email}
        </PageHeader>
        <p className="-mt-3 mb-5 flex items-center gap-2 text-sm text-muted-foreground">
          Plan: {account.loading ? "…" : account.premium ? <PremiumBadge /> : "Free"}
        </p>
        <div className="mb-6 flex flex-wrap gap-2">
          <Button asChild size="lg">
            <Link to="/daily-speed">Play Speed Rush</Link>
          </Button>
          <Button asChild size="lg" variant="secondary">
            <Link to="/history">History & insights</Link>
          </Button>
          <Button
            size="lg"
            variant="secondary"
            onClick={async () => {
              await signOut(queryClient);
              void navigate({ to: "/auth", replace: true });
            }}
          >
            Sign out
          </Button>
        </div>
        <AppearanceSettings />
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader eyebrow="Account" title={mode === "signIn" ? "Sign in" : "Create your account"}>
        A free account lets you play Speed Rush and keeps your results on every device.
      </PageHeader>

      <div className="rounded-2xl border border-border bg-surface/70 p-5">
        <button
          type="button"
          onClick={() => void onGoogle()}
          className="flex h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-md border border-[#8E918F] bg-[#131314] px-3 text-sm font-medium leading-5 text-[#E3E3E3]"
        >
          <svg
            aria-hidden="true"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            className="size-[18px]"
          >
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
            />
          </svg>
          Continue with Google
        </button>

        <p className="my-4 text-center text-xs uppercase tracking-[0.18em] text-muted-foreground">
          or with email
        </p>

        <form onSubmit={(event) => void onSubmit(event)} className="space-y-3">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              required
              autoComplete="email"
              className="mt-1.5 h-11"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              required
              minLength={8}
              autoComplete={mode === "signIn" ? "current-password" : "new-password"}
              className="mt-1.5 h-11"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          {message && (
            <p
              role="status"
              className={`text-sm ${message.error ? "text-destructive" : "text-primary"}`}
            >
              {message.text}
            </p>
          )}
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {mode === "signIn" ? "Sign in" : "Create account"}
          </Button>
        </form>

        {mode === "signIn" && (
          <button
            type="button"
            disabled={busy}
            className="mx-auto mt-4 block cursor-pointer text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            onClick={() => void onForgot()}
          >
            Forgot password?
          </button>
        )}

        <button
          type="button"
          className="mx-auto mt-4 block cursor-pointer text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          onClick={() => {
            setMode(mode === "signIn" ? "signUp" : "signIn");
            setMessage(null);
          }}
        >
          {mode === "signIn" ? "New here? Create an account" : "Already have an account? Sign in"}
        </button>
      </div>
    </Page>
  );
}
