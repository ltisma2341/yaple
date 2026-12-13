import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Page, PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

const TITLE = "Set a new password — Yaple";
const DESCRIPTION = "Choose a new password for your Yaple account.";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResetPassword,
});

/** Opened from the link in the password email, which signs the player in just long enough to set a new one. */
function ResetPassword() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (result.error) setError(result.error.message);
    else void navigate({ to: "/auth", replace: true });
  };

  return (
    <Page>
      <PageHeader eyebrow="Account" title="Set a new password">
        Pick a new password of at least 8 characters.
      </PageHeader>
      <div className="rounded-2xl border border-border bg-surface/70 p-5">
        {auth.status === "loading" ? (
          <p className="text-sm text-muted-foreground">Checking your link…</p>
        ) : auth.status === "signedOut" ? (
          <div>
            <p className="text-sm text-muted-foreground">
              This link has expired or was already used. Ask for a new one from the sign-in page.
            </p>
            <Button asChild className="mt-4" size="lg">
              <Link to="/auth">Back to sign in</Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={(event) => void onSubmit(event)} className="space-y-3">
            <div>
              <Label htmlFor="new-password">New password</Label>
              <Input
                id="new-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                className="mt-1.5 h-11"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            {error && (
              <p role="status" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              Save new password
            </Button>
          </form>
        )}
      </div>
    </Page>
  );
}
