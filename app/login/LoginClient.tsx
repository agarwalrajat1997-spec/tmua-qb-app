"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabaseBrowser } from "@/utils/supabase/browser";
import { safeLoginDestination } from "@/lib/auth/login-destination";
import { loginErrorMessage } from "@/lib/auth/login-error";
import styles from "./login.module.css";

type Props = { uiMark: string };

const LOGIN_ERROR_MESSAGES: Record<string, string> = {
  invalid_or_consumed_link:
    "This link is invalid, expired or already used. Request a new link below and open the newest email in this browser on this device.",
  missing_code:
    "That sign-in link did not contain a valid login token. Request a fresh link below and open only the newest email in this same browser and device.",
  callback_exchange_failed:
    "That sign-in link could not create a session. Request a fresh link below and open only the newest email in this same browser and device.",
  missing_env:
    "Login is temporarily unavailable. Please contact Thriving Scholars support.",
};

export default function LoginClient({ uiMark }: Props) {
  const router = useRouter();
  const search = useSearchParams();

  const nextPath = safeLoginDestination(search.get("next"));
  const destinationPath = nextPath.split("?")[0];
  const isEsat =
    destinationPath === "/esat" ||
    destinationPath.startsWith("/esat/") ||
    destinationPath.startsWith("/esat-");

  const supabase = useMemo(() => supabaseBrowser(), []);

  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const e = search?.get("e");
    if (e) {
      setErr(
        LOGIN_ERROR_MESSAGES[e] ??
          "The sign-in link could not be completed. Request a fresh link below.",
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (data?.session) router.replace(nextPath);
      } catch {}
    })();
  }, [supabase, router, nextPath]);

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setErr(null);
    setMsg(null);

    const em = email.trim().toLowerCase();

    if (!em || !em.includes("@")) {
      setErr("Enter a valid email.");
      return;
    }

    setBusy(true);

    try {
      const intentResponse = await fetch("/api/auth/login-intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ next: nextPath }),
        cache: "no-store",
      });

      if (!intentResponse.ok) {
        throw new Error("Could not save the requested portal.");
      }

      const redirectTo = `${window.location.origin}/auth/callback`;

      const { error } = await supabase.auth.signInWithOtp({
        email: em,
        options: { emailRedirectTo: redirectTo },
      });

      if (error) throw error;

      setMsg(
        "Check your inbox or spam folder. Open the newest link in this browser on this device.",
      );
    } catch (ex: unknown) {
      setErr(loginErrorMessage(ex));
    } finally {
      setBusy(false);
    }
  }

  const productName = isEsat ? "ESAT" : "TMUA";

  return (
    <main className={styles.page} data-ui={uiMark}>
      <section className={styles.card} aria-labelledby="login-heading">
        <div className={styles.brand}>Thriving Scholars</div>
        <h1 id="login-heading">Sign in to {productName}</h1>
        <p id="email-help" className={styles.description}>
          Use the student email registered for your trial or paid access.
        </p>

        <form className={styles.form} onSubmit={sendLink}>
          <label htmlFor="login-email">Student email</label>
          <input
            id="login-email"
            name="email"
            type="email"
            required
            aria-describedby="email-help"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setMsg(null);
              setErr(null);
            }}
            readOnly={busy}
            placeholder="name@example.com"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
          />
          <button type="submit" disabled={busy}>
            {busy ? "Sending…" : "Email my sign-in link"}
          </button>
          {err && <p role="alert" className={styles.error}>{err}</p>}
          {msg && <p role="status" className={styles.success}>{msg}</p>}
        </form>

        <details className={styles.help}>
          <summary>Need help signing in?</summary>
          <p>Each link works once. Use the latest email on the device where you requested it.</p>
          <p>If someone paid for you, enter your student email. New purchases can take a few minutes to appear.</p>
          <p>
            <a href="mailto:outreach@thrivingscholars.com">Email support</a>
            {" · "}
            <a href="https://wa.me/447459070019" target="_blank" rel="noopener noreferrer">WhatsApp us</a>
          </p>
        </details>
      </section>
    </main>
  );
}
