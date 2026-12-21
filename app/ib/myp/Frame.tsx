"use client";
import { useState, type ReactNode } from "react";
import { supabaseBrowser } from "@/utils/supabase/browser";
import IbBrand from "../IbBrand";
import ib from "../ib.module.css";
import s from "./myp.module.css";

export default function Frame({email,children}:{email?:string;children:ReactNode}) {
  const [status,setStatus] = useState<"idle"|"pending"|"error">("idle");
  async function logout() {
    setStatus("pending");
    try {
      const {error} = await supabaseBrowser().auth.signOut({scope:"local"});
      if (error) throw error;
      window.location.replace("/ib-login?next=%2Fib%2Fmyp");
    } catch { setStatus("error"); }
  }
  return <div className={ib.app}>
    <a href="#myp" className={ib.skipLink}>Skip to content</a>
    <header className={ib.topbar}>
      <a href="/ib/myp" aria-label="MYP home" className={ib.brandLink}><IbBrand /></a>
      {email ? <div className={ib.account}>
        <span className={ib.email} title={email}>{email}</span>
        <button type="button" className={ib.logout} disabled={status==="pending"} onClick={logout}>{status==="pending" ? "Signing out…" : "Sign out ↗"}</button>
      </div> : <span className={s.headerLabel}>MYP 4 &amp; 5</span>}
    </header>
    {status==="error" && <p role="alert" className={s.alert}>Sign out failed. Please try again.</p>}
    {children}
  </div>;
}

export function Unavailable({email}:{email?:string}) {
  return <Frame email={email}>
    <main id="myp" className={s.wait}>
      <span className={s.kicker}>IB MYP 4 &amp; 5</span>
      <h1>{email ? "MYP access required" : "We couldn’t load the portal"}<span>.</span></h1>
      {email ? <p>You’re signed in as <strong>{email}</strong>. Ask Thriving Scholars to add this address to the MYP list, or sign out and use your invited email. Diploma Programme access is separate.</p> : <p>We couldn’t check your membership or load your study materials. Please try again in a moment.</p>}
      <a className={ib.primaryButton} href="/ib/myp">{email ? "Check access again" : "Try again"} ↗</a>
    </main>
  </Frame>;
}
