import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import jpeg from "jpeg-js";
import { z } from "zod/v3";
import { StudioError } from "./http";

export const PHONE_UPLOAD_TTL_MS = 15 * 60_000;
export const PHONE_IMAGE_MAX_BYTES = 2_500_000;
const JPEG_PREFIX = "data:image/jpeg;base64,";
const MAX_SIDE = 1600;
const invalidPhoto = () => new StudioError(400, "This photo could not be read. Choose another photo.");
const smallerPhoto = () => new StudioError(413, "Choose a smaller photo and try again.");
const processingUnavailable = () => new StudioError(503, "We couldn't process the photo just now. Keep it selected and try sending again.");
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
  if (typeof value !== "string" || !value.startsWith(JPEG_PREFIX) ||
      value.length > JPEG_PREFIX.length + 4 * Math.ceil(PHONE_IMAGE_MAX_BYTES / 3)) throw smallerPhoto();
  const encoded = value.slice(JPEG_PREFIX.length);
  if (encoded.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw invalidPhoto();
  const bytes = Buffer.from(encoded, "base64");
  if (bytes.length > PHONE_IMAGE_MAX_BYTES) throw smallerPhoto();
  if (bytes.length < 4 || bytes.readUInt16BE(0) !== 0xffd8 || bytes.readUInt16BE(bytes.length - 2) !== 0xffd9)
    throw invalidPhoto();

  // Both studios send a bounded, browser-generated JPEG. Keep its codec inside
  // the function bundle so QR uploads do not depend on a native binary at runtime.
  if (typeof jpeg?.decode !== "function" || typeof jpeg?.encode !== "function") {
    console.error("Phone upload JPEG codec unavailable");
    throw processingUnavailable();
  }
  let pixels;
  try {
    pixels = jpeg.decode(bytes, {
      useTArray: true, formatAsRGBA: true, tolerantDecoding: false,
      maxResolutionInMP: MAX_SIDE * MAX_SIDE / 1_000_000, maxMemoryUsageInMB: 96,
    });
  } catch {
    throw invalidPhoto();
  }
  const { width, height, data } = pixels;
  if (!width || !height || width > MAX_SIDE || height > MAX_SIDE || data.length !== width * height * 4)
    throw invalidPhoto();
  // Pass only pixels. Decoder results can also contain EXIF and comments.
  let clean: Buffer;
  try {
    clean = jpeg.encode({ width, height, data }, 88).data;
    if (clean.length > PHONE_IMAGE_MAX_BYTES) clean = jpeg.encode({ width, height, data }, 72).data;
  } catch {
    console.error("Phone upload JPEG encoding failed");
    throw processingUnavailable();
  }
  if (clean.length > PHONE_IMAGE_MAX_BYTES) throw smallerPhoto();
  return { image: JPEG_PREFIX + clean.toString("base64"), hash: createHash("sha256").update(bytes).digest("hex") };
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
