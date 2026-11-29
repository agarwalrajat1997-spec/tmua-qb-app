"use client";
import { useEffect, useRef, useState } from "react";
import { Camera, Check, ImagePlus, Smartphone } from "lucide-react";
import { preparePhoto } from "../lib/ink";
import { mobileUploadRequest, PhoneUploadError, type PhoneStatus } from "../lib/phone-upload";
import styles from "./photo-upload.module.css";

export function MobilePhotoUpload() {
  const [token, setToken] = useState("");
  const [status, setStatus] = useState<PhoneStatus["state"] | "loading" | "expired">("loading");
  const [photo, setPhoto] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [connectionError, setConnectionError] = useState("");
  const [note, setNote] = useState("");
  const [retry, setRetry] = useState(0);
  const camera = useRef<HTMLInputElement>(null), gallery = useRef<HTMLInputElement>(null);
  const mounted = useRef(true), preparing = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    // Keep the capability in the fragment so a phone refresh can recover its receipt.
    const value = window.location.hash.slice(1);
    if (!/^[A-Za-z0-9_-]{43}$/.test(value)) { setStatus("expired"); return; }
    setToken(value);
    let stopped = false, timer: ReturnType<typeof setTimeout> | undefined;
    const controller = new AbortController();
    async function check() {
      try {
        const next = await mobileUploadRequest(value, undefined, AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]));
        if (stopped) return;
        setStatus((previous) => previous === "received" || (previous === "uploaded" && next.state === "waiting") ? previous : next.state);
        setConnectionError("");
        if (next.state === "received") { setPhoto(""); return; }
      } catch (e) {
        if (stopped) return;
        if (e instanceof PhoneUploadError && e.status === 410) { setStatus("expired"); return; }
        setConnectionError("Could not connect. Check your internet connection and retry.");
      }
      if (!stopped) timer = setTimeout(check, 2000);
    }
    void check();
    return () => { stopped = true; controller.abort(); clearTimeout(timer); };
  }, [retry]);
  async function select(file?: File) {
    if (!file || preparing.current) return;
    preparing.current = true; setBusy(true); setError(""); setNote("Preparing your photo…");
    try {
      const prepared = await preparePhoto(file);
      if (prepared.data.length > 3_333_360) throw Error("This photo is too detailed. Crop it closer to your working and try again.");
      if (mounted.current) { setPhoto(prepared.data); setNote(""); }
    } catch (e) { if (mounted.current) { setError(e instanceof Error ? e.message : "Choose another photo."); setNote(""); } }
    finally { preparing.current = false; if (mounted.current) setBusy(false); }
  }
  async function send() {
    if (!photo || busy || !token) return;
    setBusy(true); setError(""); setNote("Sending your photo…");
    try {
      const response = await mobileUploadRequest(token, photo);
      if (mounted.current) { setStatus((previous) => previous === "received" ? previous : response.state); setNote(""); }
    } catch (e) {
      if (mounted.current) {
        setNote("");
        if (e instanceof PhoneUploadError && e.status === 410) setStatus("expired");
        else setError(e instanceof Error ? e.message : "Photo not sent. Please try again.");
      }
    } finally { if (mounted.current) setBusy(false); }
  }
  const sent = status === "uploaded" || status === "received";
  return <main className={styles.mobilePage}>
    <section className={styles.mobileCard}>
      <div className={styles.mobileBrand}>THRIVING SCHOLARS</div>
      <div className={styles.mobileIcon}>{sent ? <Check size={27} /> : <Smartphone size={27} />}</div>
      <h1>{status === "expired" ? "Open a new QR code" : status === "received" ? "Photo added to your pad" : sent ? "Photo sent" : "Add your working"}</h1>
      <p>{status === "expired" ? "This link has expired or closed. On your computer, open Add photo and scan the new code." : status === "received" ? "Return to your computer, check the photo and select Submit working for AI feedback. You can close this page." : sent ? "Keep the photo window open on your computer. Your photo will appear there automatically." : "Take a clear photo of your working, or choose one from your gallery."}</p>
      {status === "waiting" && <>
        {photo && <img className={styles.preview} src={photo} alt="Your selected working, ready to send" />}
        <div className={styles.mobileActions}>
          {photo ? <><button className={styles.primary} disabled={busy} onClick={() => void send()}>{busy ? "Sending…" : "Send to my computer"}</button><button className={styles.secondary} disabled={busy} onClick={() => { setPhoto(""); setError(""); }}>Choose a different photo</button></> : <>
            <button className={styles.primary} disabled={busy} onClick={() => camera.current?.click()}><Camera size={18} />Take a photo</button>
            <button className={styles.secondary} disabled={busy} onClick={() => gallery.current?.click()}><ImagePlus size={18} />Choose from gallery</button>
          </>}
        </div>
        <input ref={camera} hidden type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(e) => { void select(e.target.files?.[0]); e.target.value = ""; }} />
        <input ref={gallery} hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { void select(e.target.files?.[0]); e.target.value = ""; }} />
        <small>JPEG, PNG or WebP · up to 10 MB<br />One photo goes directly to your open working pad.</small>
      </>}
      <div className={styles.mobileStatus} role="status">{status === "loading" ? "Connecting to your pad…" : note}</div>
      {error && <><p className={styles.error} role="alert">{error}</p>{status === "loading" && <button className={styles.secondary} onClick={() => setRetry((n) => n + 1)}>Retry connection</button>}</>}
      {connectionError && status !== "received" && <><p className={styles.error} role="alert">{connectionError}</p>{status === "loading" && <button className={styles.secondary} onClick={() => setRetry((n) => n + 1)}>Retry connection</button>}</>}
    </section>
  </main>;
}
