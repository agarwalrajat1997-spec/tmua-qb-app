import type { Programme } from "./steps";
import { serviceFetch } from "../../../lib/auth/service-recovery";

export async function needsTour(exam: Programme, viewer: string, signal: AbortSignal) {
  const response = await serviceFetch("/api/portal-tour?exam=" + exam, {
    cache: "no-store", credentials: "same-origin", signal,
  });
  if (!response.ok) throw new Error("Could not check the introduction.");
  const result = await response.json();
  if (result.viewerId !== viewer || typeof result.required !== "boolean" ||
      typeof result.completed !== "boolean" || (result.required && result.completed)) {
    throw new Error("Invalid progress response.");
  }
  return result.required as boolean;
}

export async function skipTour(exam: Programme, viewer: string) {
  const response = await serviceFetch("/api/portal-tour", {
    method: "PUT", credentials: "same-origin", cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ exam, expectedUserId: viewer, action: "skip" }),
  });
  if (!response.ok) throw new Error("Could not save the introduction.");
  const result = await response.json();
  if (result.viewerId !== viewer || result.completed !== true) throw new Error("Unconfirmed progress.");
}
