import { useEffect, useRef, useState } from "react";
import { Check, Copy, Laptop, RefreshCw, Smartphone, X } from "lucide-react";
import { useDialogFocus } from "../lib/useDialogFocus";
import { phoneSessionAction, phoneUploadUrl, pollPhoneSession, PhoneUploadError, type PhoneSession } from "../lib/phone-upload";
import styles from "./photo-upload.module.css";

export function PhotoUploadDialog({ padKey, qid, contentVersion, onClose, onChooseFile, onPhoto, hasPhoto, deviceError }: {
  padKey: string; qid: string; contentVersion: string;
  onClose: () => void; onChooseFile: () => void;
  onPhoto: (image: string) => Promise<boolean>; hasPhoto: boolean; deviceError: string;
}) {
  const [session, setSession] = useState<PhoneSession>();
  const [qr, setQr] = useState("");
  const [message, setMessage] = useState("Preparing your QR code…");
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [expired, setExpired] = useState(false);
  const [copied, setCopied] = useState(false);
  const callbacks = useRef({ onPhoto, onClose });
  callbacks.current = { onPhoto, onClose };
  useDialogFocus(true, onClose);

  useEffect(() => {
    let stopped = false, timer: ReturnType<typeof setTimeout> | undefined;
    let created: PhoneSession | undefined, imported = false;
    const controller = new AbortController();
    setSession(undefined); setQr(""); setError(""); setExpired(false); setCopied(false);
    setMessage("Preparing your QR code…");
    async function poll() {
      if (stopped || !created) return;
      if (Date.now() >= Date.parse(created.expiresAt)) {
        setExpired(true); setQr(""); setMessage("Your QR code has expired."); return;
      }
      try {
        const status = await pollPhoneSession(created.id, AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]));
        if (stopped) return;
        if (status.state === "uploaded" && status.image) {
          setMessage("Adding your photo to this pad…");
          if (!imported) imported = await callbacks.current.onPhoto(status.image);
          if (stopped) return;
          if (!imported) throw Error("Could not add the photo. Close this window and try again.");
          await phoneSessionAction("phone-finish", { id: created.id });
          if (!stopped) callbacks.current.onClose();
          return;
        }
        if (status.state === "received") { callbacks.current.onClose(); return; }
        setError(""); setMessage("Waiting for your photo…");
      } catch (e) {
        if (stopped) return;
        if (e instanceof PhoneUploadError && [401, 403, 409, 410].includes(e.status)) {
          setExpired(true); setQr(""); setError(e.message); return;
        }
        setError(e instanceof Error ? e.message : "Reconnecting… Keep this window open.");
      }
      if (!stopped) timer = setTimeout(poll, 1500);
    }
    void (async () => {
      try {
        created = await phoneSessionAction<PhoneSession>("phone-create", { padKey, qid, contentVersion });
        if (stopped) { void phoneSessionAction("phone-cancel", { id: created.id }, true).catch(() => {}); return; }
        const QRCode = await import("qrcode");
        const data = await QRCode.toDataURL(phoneUploadUrl(window.location.origin, created.token), {
          width: 224, margin: 4, errorCorrectionLevel: "M", color: { dark: "#381616", light: "#ffffff" },
        });
        if (stopped) return;
        setSession(created); setQr(data); setMessage("Waiting for your photo…");
        void poll();
      } catch (e) {
        if (!stopped) { setError(e instanceof Error ? e.message : "Could not prepare your QR code."); setExpired(true); setMessage(""); }
      }
    })();
    return () => {
      stopped = true; controller.abort(); clearTimeout(timer);
      // Preserve the receipt briefly for the phone's confirmation. Images are already erased.
      if (created && !imported) void phoneSessionAction("phone-cancel", { id: created.id }, true).catch(() => {});
    };
  }, [padKey, qid, contentVersion, retry]);

  return <div className={styles.backdrop} onPointerDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="photo-upload-title">
      <button className={styles.close} onClick={onClose} aria-label="Close photo upload"><X size={19} /></button>
      <span className={styles.eyebrow}>YOUR WORKING</span>
      <h2 id="photo-upload-title">Add a photo</h2>
      <p className={styles.intro}>Bring your handwritten working onto this pad.</p>
      <div className={styles.options}>
        <div className={styles.device}>
          <Laptop size={25} strokeWidth={1.5} />
          <h3>From this device</h3>
          <p>Choose a photo saved on your computer or tablet.</p>
          <button className={styles.primary} onClick={onChooseFile}>Choose photo</button>
          <small>JPEG, PNG or WebP · up to 10 MB</small>
          {deviceError && <p className={styles.error} role="alert">{deviceError}</p>}
        </div>
        <div className={styles.phone}>
          <Smartphone size={25} strokeWidth={1.5} />
          <h3>From your phone</h3>
          <p>Scan to take a photo or choose one. It will appear here automatically.</p>
          <div className={styles.qr}>
            {qr ? <img src={qr} width={224} height={224} alt="Scan this QR code with your phone to add a photo to this pad" /> : <span>{expired ? "Create a new QR code" : "Preparing QR…"}</span>}
          </div>
          <p className={styles.status} role="status">{message}</p>
          {error && <p className={styles.error} role="alert">{error}</p>}
          {expired ? <button className={styles.textButton} onClick={() => setRetry((n) => n + 1)}><RefreshCw size={14} />New QR code</button> : session && <>
            <small>No phone sign-in · valid for 15 minutes</small>
            <button className={styles.textButton} onClick={async () => {
              try { await navigator.clipboard.writeText(phoneUploadUrl(window.location.origin, session.token)); setCopied(true); }
              catch { setError("Could not copy the link. Scan the QR code instead."); }
            }}>{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? "Link copied" : "Copy phone link"}</button>
          </>}
        </div>
      </div>
      <p className={styles.footnote}>{hasPhoto ? "Adding a photo replaces the current photo on this pad. " : ""}Check your photo, then select Submit working for AI feedback.</p>
    </section>
  </div>;
}
