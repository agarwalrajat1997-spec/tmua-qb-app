import { createClient } from "@supabase/supabase-js";
import { createHash, timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Short-lived publication capability, limited to this exact approved workbook.
// The raw token is never stored in source. No other object can be read or changed.
const TOKEN_HASH = "ad709430ae518831d0d0aed3db96931d948e58e58da8fcfee5d3e918f5447f38";
const EXPIRES_AT = Date.parse("2026-11-29T07:34:42Z");
const FILE_HASH = "03d4d51f477cdf358738b4c3e5c8fd1d12e842b8c323954e99718ce1aadf6471";
const FILE_SIZE = 140799;
const FILENAME = "TMUA_Trigonometry_Notes_and_15_Questions.pdf";
const BUCKET = "tmua-class-homework";
const OBJECT_PATH = "2026-11-29-session-10/" + FILENAME;
const SESSION_ID = "354530d4-ece6-46e0-aa15-b434ea451ac2";
const SESSION_START = "2026-11-29T11:30:00.000Z";

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

export async function POST(request) {
  if (Date.now() > EXPIRES_AT) return json({ error: "This publication capability has expired." }, 410);
  const target = new URL(request.url);
  if (target.hostname !== "apps.thrivingscholars.com") return json({ error: "Use the TMUA portal." }, 403);
  const supplied = request.headers.get("authorization") || "";
  if (!supplied.startsWith("Bearer ") || supplied.length > 200) return json({ error: "Publication authorization is required." }, 401);
  const tokenHash = createHash("sha256").update(supplied.slice(7)).digest();
  if (!timingSafeEqual(tokenHash, Buffer.from(TOKEN_HASH, "hex"))) return json({ error: "Invalid publication authorization." }, 403);
  const origin = request.headers.get("origin");
  if (origin && origin !== target.origin) return json({ error: "Invalid request origin." }, 403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/pdf") return json({ error: "A PDF is required." }, 415);
  if (request.headers.has("content-length") && Number(request.headers.get("content-length")) !== FILE_SIZE) return json({ error: "Use the approved workbook." }, 400);

  try {
    const reader = request.body?.getReader();
    if (!reader) return json({ error: "No file received." }, 400);
    const chunks = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > FILE_SIZE) {
        await reader.cancel();
        return json({ error: "Use the approved workbook." }, 413);
      }
      chunks.push(Buffer.from(value));
    }
    const bytes = Buffer.concat(chunks);
    if (size !== FILE_SIZE || createHash("sha256").update(bytes).digest("hex") !== FILE_HASH) return json({ error: "The file does not match the approved workbook." }, 400);

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;
    if (!url || !key || new URL(url).origin !== "https://pnkzxzigpkvhlmhsmzdd.supabase.co") return json({ error: "Homework storage is unavailable." }, 503);
    const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const session = await supabase.from("tmua_class_sessions").select("id,starts_at").eq("id", SESSION_ID).single();
    if (session.error || !session.data || new Date(session.data.starts_at).toISOString() !== SESSION_START) return json({ error: "The target session could not be verified." }, 409);
    const bucket = await supabase.storage.getBucket(BUCKET);
    if (bucket.error || !bucket.data || bucket.data.public) return json({ error: "Private homework storage could not be verified." }, 409);

    // Never overwrite any object, including an earlier successful publication.
    const uploaded = await supabase.storage.from(BUCKET).upload(OBJECT_PATH, bytes, { contentType: "application/pdf", cacheControl: "3600", upsert: false });
    const saved = await supabase.storage.from(BUCKET).download(OBJECT_PATH);
    if (saved.error || !saved.data) return json({ error: uploaded.error ? "The workbook could not be stored." : "The stored workbook could not be checked." }, 503);
    const savedBytes = new Uint8Array(await saved.data.arrayBuffer());
    const savedHash = createHash("sha256").update(savedBytes).digest("hex");
    if (savedBytes.byteLength !== FILE_SIZE || savedHash !== FILE_HASH) return json({ error: "The stored workbook did not match." }, 409);
    return json({ ok: true, size: savedBytes.byteLength, sha256: savedHash, pdfUrl: "/tmua-classes/homework/" + FILENAME });
  } catch {
    return json({ error: "Publication could not be completed." }, 503);
  }
}

