import type { Programme } from "./steps";

type Visit = { viewerId: string; seen: boolean };
const storageKey = (exam: Programme, viewer: string) => `ts:tour:v1:${exam}:${viewer}`;

function seenHere(key: string) {
  try { return localStorage.getItem(key) === "seen"; } catch { return false; }
}

// Shared by the bank entry point and the dashboard. Checking eligibility never
// records an impression. Only the dashboard actually presenting the tour does.
export async function firstVisit(exam: Programme, viewer?: string) {
  try {
    const response = await fetch("/api/portal-tour?exam=" + exam, {
      cache: "no-store", credentials: "same-origin", signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return false;
    const visit: Visit = await response.json();
    if (!visit.viewerId || (viewer && viewer !== visit.viewerId) || visit.seen !== false) return false;
    if (!seenHere(storageKey(exam, visit.viewerId))) return true;
    // The previous device-local receipt outlived a dropped network request.
    void claimTour(exam, visit.viewerId);
  } catch { /* An unavailable tour service must not block study. */ }
  return false;
}

export async function claimTour(exam: Programme, viewer: string) {
  try {
    const response = await fetch("/api/portal-tour", {
      method: "PUT", credentials: "same-origin", keepalive: true, signal: AbortSignal.timeout(4000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ exam, expectedUserId: viewer }),
    });
    if (response.ok) {
      const result = await response.json();
      return result.viewerId === viewer && result.show === true;
    }
    if (response.status < 500) return false;
  } catch { /* Save locally if the server is temporarily unreachable. */ }
  const key = storageKey(exam, viewer);
  if (seenHere(key)) return false;
  try { localStorage.setItem(key, "seen"); } catch { /* Storage is disabled. */ }
  return true;
}
