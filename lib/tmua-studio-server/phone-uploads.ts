import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod/v3";
import { StudioError } from "./http";

export const PHONE_UPLOAD_TTL_MS = 15 * 60_000;
export const PHONE_IMAGE_MAX_BYTES = 2_500_000;
const TABLE = "tmua_studio_phone_uploads";
const idSchema = z.string().uuid();
const expired = () => new StudioError(410, "This upload link has expired or closed. Open Add photo on your computer for a new QR code.");
const unavailable = () => new StudioError(503, "Phone upload is temporarily unavailable. You can still upload from this device.");
export function phoneTokenHash(token: unknown) {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw expired();
  return createHash("sha256").update(token).digest("hex");
}
export function phonePadKey(value: unknown, userId: string) {
  const key = z.string().min(1).max(400).regex(/^[\w:./ @-]+$/).parse(value);
  if (!key.split(":").some((part, i, parts) => part === "user" && parts[i + 1] === userId))
    throw new StudioError(403, "This working pad belongs to another account.");
  return createHash("sha256").update(key).digest("hex");
}
export async function createPhoneUpload(db: SupabaseClient, userId: string, padKey: unknown) {
  const pad = phonePadKey(padKey, userId);
  const now = new Date();
  const { error: cleanupError } = await db.from(TABLE).delete().eq("user_id", userId).lte("expires_at", now.toISOString()).retry(false);
  if (cleanupError) throw unavailable();
  const count = await db.from(TABLE).select("id", { count: "exact", head: true }).eq("user_id", userId).neq("pad_key", pad).retry(false);
  if (count.error) throw unavailable();
  if ((count.count ?? 0) >= 10) throw new StudioError(429, "Close an earlier photo upload, or wait 15 minutes before opening another.");
  const token = randomBytes(32).toString("base64url");
  const id = randomUUID();
  const expiresAt = new Date(now.getTime() + PHONE_UPLOAD_TTL_MS).toISOString();
  // One live capability per pad. Reopening the dialog revokes its previous QR.
  const { error } = await db.from(TABLE).upsert({
    id, user_id: userId, pad_key: pad, token_hash: phoneTokenHash(token),
    expires_at: expiresAt, state: "waiting", image: null, image_hash: null,
  }, { onConflict: "user_id,pad_key" }).retry(false);
  if (error) throw unavailable();
  return { id, token, expiresAt };
}
async function ownerRow(db: SupabaseClient, userId: string, id: unknown) {
  const result = await db.from(TABLE).select("id,state,image,expires_at").eq("id", idSchema.parse(id)).eq("user_id", userId).gt("expires_at", new Date().toISOString()).maybeSingle().retry(false);
  if (result.error) throw unavailable();
  if (!result.data) throw expired();
  return result.data;
}
export async function readPhoneUpload(db: SupabaseClient, userId: string, id: unknown) {
  const row = await ownerRow(db, userId, id);
  return { state: row.state, image: row.image ?? undefined, expiresAt: row.expires_at };
}
export async function finishPhoneUpload(db: SupabaseClient, userId: string, id: unknown, cancel = false) {
  const parsed = idSchema.parse(id);
  if (cancel) {
    const result = await db.from(TABLE).delete().eq("id", parsed).eq("user_id", userId).retry(false);
    if (result.error) throw unavailable();
  } else {
    const result = await db.from(TABLE).update({ state: "received", image: null }).eq("id", parsed).eq("user_id", userId).eq("state", "uploaded").gt("expires_at", new Date().toISOString()).select("id").maybeSingle().retry(false);
    if (result.error) throw unavailable();
    if (!result.data) {
      const row = await ownerRow(db, userId, parsed);
      if (row.state !== "received") throw new StudioError(409, "The photo has not arrived yet.");
    }
  }
  return { ok: true };
}
async function capabilityRow(db: SupabaseClient, token: unknown) {
  const hash = phoneTokenHash(token);
  const result = await db.from(TABLE).select("id,state,expires_at,image_hash").eq("token_hash", hash).gt("expires_at", new Date().toISOString()).maybeSingle().retry(false);
  if (result.error) throw unavailable();
  if (!result.data) throw expired();
  return { ...result.data, tokenHash: hash };
}
export async function phoneUploadStatus(db: SupabaseClient, token: unknown) {
  const row = await capabilityRow(db, token);
  // A QR grants permission to send ONE image, never read a notebook or image.
  return { state: row.state, expiresAt: row.expires_at };
}
export async function validatePhoneImage(value: unknown) {
  if (typeof value !== "string" || !value.startsWith("data:image/jpeg;base64,") || value.length > Math.ceil(PHONE_IMAGE_MAX_BYTES * 4 / 3) + 32)
    throw new StudioError(413, "Choose a smaller photo and try again.");
  const encoded = value.slice(23);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw new StudioError(400, "This photo could not be read. Choose another photo.");
  const bytes = Buffer.from(encoded, "base64");
  if (!bytes.length || bytes.length > PHONE_IMAGE_MAX_BYTES) throw new StudioError(413, "Choose a smaller photo and try again.");
  try {
    const { default: sharp } = await import("sharp");
    const decoded = sharp(bytes, { limitInputPixels: 2_560_000, failOn: "warning" });
    const metadata = await decoded.metadata();
    if (metadata.format !== "jpeg" || !metadata.width || !metadata.height || metadata.width > 1600 || metadata.height > 1600) throw Error();
    // Decode and re-encode to reject malformed payloads and strip metadata.
    const clean = await decoded.jpeg({ quality: 90 }).toBuffer();
    return { image: `data:image/jpeg;base64,${clean.toString("base64")}`, hash: createHash("sha256").update(bytes).digest("hex") };
  } catch {
    throw new StudioError(400, "This photo could not be read. Choose another photo.");
  }
}
export async function receivePhoneUpload(db: SupabaseClient, token: unknown, image: unknown) {
  const row = await capabilityRow(db, token);
  const clean = await validatePhoneImage(image);
  if (row.state !== "waiting") {
    if (row.image_hash === clean.hash) return { state: row.state }; // Safe retry after a lost response.
    throw new StudioError(409, "This QR code has already sent a photo. Open Add photo for another.");
  }
  const result = await db.from(TABLE).update({ image: clean.image, image_hash: clean.hash, state: "uploaded" }).eq("id", row.id).eq("token_hash", row.tokenHash).eq("state", "waiting").gt("expires_at", new Date().toISOString()).select("id").maybeSingle().retry(false);
  if (result.error) throw unavailable();
  if (!result.data) {
    const current = await capabilityRow(db, token);
    if (current.image_hash === clean.hash) return { state: current.state };
    throw new StudioError(409, "This QR code has already been used. Open Add photo for another.");
  }
  return { state: "uploaded" };
}
