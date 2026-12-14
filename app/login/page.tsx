"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import { useAuth } from "../AuthProvider";
import AppHeader from "../AppHeader";

type Mode = "signin" | "signup";

export default function LoginPage() {
  const { session, loading } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Already signed in? Go straight to the splitter.
  useEffect(() => {
    if (!loading && session) router.replace("/");
  }, [loading, session, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);

    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError(error.message);
    } else {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) setError(error.message);
      else if (!data.session)
        setError(
          "Account created, but Supabase is still asking for email confirmation. " +
            'Turn off "Confirm email" in Supabase (Authentication → Sign In / Providers → Email), then log in.',
        );
    }
    // On success, onAuthStateChange updates the session and the effect above redirects.
    setBusy(false);
  };

  return (
    <main className="narrow">
      <AppHeader
        title="Split the Bill"
        subtitle={mode === "signin" ? "Log in to split bills and see your history." : "Create an account to get started."}
      />

      <section className="card">
        {!supabaseConfigured && (
          <p className="warn" style={{ marginTop: 0, marginBottom: 14 }}>
            Supabase isn&apos;t connected yet. Add your project URL and anon key to{" "}
            <code>.env.local</code> (see <code>.env.local.example</code>) and restart the app.
          </p>
        )}

        <div className="tabs" role="group" aria-label="Log in or sign up">
          <button type="button" aria-pressed={mode === "signin"} onClick={() => { setMode("signin"); setError(null); }}>
            Log in
          </button>
          <button type="button" aria-pressed={mode === "signup"} onClick={() => { setMode("signup"); setError(null); }}>
            Create account
          </button>
        </div>

        <form onSubmit={submit} className="stack" style={{ marginTop: 18 }}>
          <div>
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {mode === "signup" && <p className="hint" style={{ marginTop: 6 }}>At least 6 characters.</p>}
          </div>
          {error && <p className="warn" role="alert" style={{ marginTop: 0 }}>{error}</p>}
          <button className="primary" type="submit" disabled={busy || !supabaseConfigured}>
            {busy ? "Please wait…" : mode === "signin" ? "Log in" : "Create account"}
          </button>
        </form>
      </section>
    </main>
  );
}
