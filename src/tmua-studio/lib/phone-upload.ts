import { STUDIO_API, studioUrl, studioViewerId } from "./api";

export type PhoneSession = { id: string; token: string; expiresAt: string };
export type PhoneStatus = { state: "waiting" | "uploaded" | "received"; expiresAt: string; image?: string };
export class PhoneUploadError extends Error {
  constructor(message: string, public status: number) { super(message); }
}
async function result<T>(response: Response): Promise<T> {
  const body = await response.json();
  if (!response.ok) throw new PhoneUploadError(body.error || "Could not connect. Please try again.", response.status);
  return body;
}
export async function phoneSessionAction<T>(action: string, body: Record<string, unknown>, keepalive = false): Promise<T> {
  const expectedUserId = studioViewerId();
  if (!expectedUserId) throw Error("Sign in to Study Studio before adding a photo.");
  return result<T>(await fetch(STUDIO_API, {
    method: "POST", credentials: "same-origin", cache: "no-store", keepalive,
    headers: { "Content-Type": "application/json", "X-TS-Studio": "1" },
    body: JSON.stringify({ ...body, action, expectedUserId }), signal: AbortSignal.timeout(30_000),
  }));
}
export async function pollPhoneSession(id: string, signal: AbortSignal) {
  return result<PhoneStatus>(await fetch(studioUrl("phone-status", { id, expectedUserId: studioViewerId() }), {
    credentials: "same-origin", cache: "no-store", signal,
  }));
}
export async function mobileUploadRequest(token: string, image?: string, signal?: AbortSignal) {
  return result<PhoneStatus>(await fetch("/api/tmua/studio/phone-upload", {
    method: image ? "POST" : "GET", credentials: "omit", cache: "no-store",
    headers: { Authorization: `Bearer ${token}`, "X-TS-Studio": "1", ...(image ? { "Content-Type": "application/json" } : {}) },
    body: image ? JSON.stringify({ image }) : undefined,
    signal: signal ?? AbortSignal.timeout(45_000),
  }));
}
export function phoneUploadUrl(origin: string, token: string) {
  // The fragment is never sent in page requests, access logs or referrers.
  return `${origin}/studio-upload#${token}`;
}
export async function phonePhotoFile(image: string) {
  if (!image.startsWith("data:image/jpeg;base64,")) throw Error("This photo could not be read. Please try again.");
  const blob = await (await fetch(image)).blob();
  return new File([blob], "phone-photo.jpg", { type: "image/jpeg" });
}
