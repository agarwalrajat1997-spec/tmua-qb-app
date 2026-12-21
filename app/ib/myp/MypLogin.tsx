"use client";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowUpRight, MailCheck, LockKeyhole } from "lucide-react";
import { supabaseBrowser } from "@/utils/supabase/browser";
import { loginErrorMessage } from "@/lib/auth/login-error";
import { courses } from "@/lib/myp/catalog";
import Frame from "./Frame";
import { symbols, Orbit } from "./Orbit";
import ib from "../ib.module.css";
import s from "./myp.module.css";

const home = "/ib/myp";
export default function MypLogin({callbackError}:{callbackError:boolean}) {
  const [email,setEmail] = useState("");
  const [sent,setSent] = useState("");
  const [busy,setBusy] = useState(false);
  const [cool,setCool] = useState(false);
  const [error,setError] = useState(callbackError ? "That link is no longer valid. Request another below." : "");
  useEffect(()=>{
    let active = true;
    void supabaseBrowser().auth.getUser().then(({data})=>{
      if (active && data.user?.email_confirmed_at && !data.user.is_anonymous) window.location.replace(home);
    }).catch(()=>{});
    return ()=>{active=false};
  },[]);
  useEffect(()=>{
    if (!cool) return;
    const timer = window.setTimeout(()=>setCool(false),60000);
    return ()=>window.clearTimeout(timer);
  },[cool]);

  async function send(event:FormEvent) {
    event.preventDefault();
    if (busy || cool) return;
    setBusy(true);
    setError("");
    const address=email.trim().toLowerCase();
    try {
      const intent=await fetch("/api/auth/login-intent",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({next:home}),cache:"no-store"});
      if (!intent.ok) throw new Error("Sign-in unavailable");
      const {error}=await supabaseBrowser().auth.signInWithOtp({
        email:address,options:{emailRedirectTo:window.location.origin+"/auth/callback"}
      });
      if (error) throw error;
      setSent(address);
      setCool(true);
    } catch(err) { setError(loginErrorMessage(err)); }
    finally {setBusy(false);}
  }

  return <Frame>
    <main id="myp" className={s.login}>
      <section className={s.welcome}>
        <div className={s.kicker}>MIDDLE YEARS PROGRAMME</div>
        <div className={s.loginTitle}><h1>IB MYP<br/>4 &amp; 5<span>.</span></h1><Orbit symbol="π" /></div>
        <p>Explore mathematics and the sciences by topic. Build your foundations in Year 4 and prepare for eAssessment in Year 5.</p>
        <div className={s.subjectList}>{courses.map(c=><div key={c.id}><i>{symbols[c.id]}</i>{c.name}</div>)}</div>
      </section>
      <section className={s.signCard}>
        <span className={s.kicker}><LockKeyhole size={14}/> STUDENT SIGN-IN</span>
        <h2>Welcome<span>.</span></h2>
        <p>Use the email address on your MYP invitation.</p>
        <form onSubmit={send}>
          <label className={ib.emailLabel} htmlFor="student-email">Email address</label>
          <input className={ib.emailInput} id="student-email" required type="email" placeholder="you@example.com" autoComplete="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} disabled={busy}/>
          <button className={s.primary} disabled={busy || cool} type="submit">{busy ? "Sending…" : cool ? "Link sent" : sent ? "Send another link" : "Email me a sign-in link"}<ArrowUpRight size={17}/></button>
        </form>
        {error && <p role="alert" className={s.alert}>{error}</p>}
        {sent && <div role="status" className={s.mail}><MailCheck size={21}/><p>Check <strong>{sent}</strong>. Open the newest link in this browser within 15 minutes. You can request a new link after a minute.</p></div>}
        <div className={s.fine}>MYP membership is separate from IB Diploma access. Contact Thriving Scholars if you need an invitation.</div>
      </section>
    </main>
  </Frame>;
}
