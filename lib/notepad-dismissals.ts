export const key = "ts_notepad_dec26_1999";
let memory = 0;
export function count() {
  try { memory = Math.max(memory, Number(localStorage.getItem(key)) || 0); } catch {}
  try {
    const item = document.cookie.split("; ").find(s => s.startsWith(key + "="));
    memory = Math.max(memory, Number(item?.split("=")[1]) || 0);
  } catch {}
  return Math.min(2, memory);
}
export function remember(value = 0) {
  memory = Math.min(2, Math.max(count(), value));
  try { localStorage.setItem(key, String(memory)); } catch {}
  try {
    const domain = /(^|\.)thrivingscholars\.com$/i.test(location.hostname)
      ? "; Domain=thrivingscholars.com; Secure" : "";
    document.cookie = key + "=" + memory + "; Max-Age=34560000; Path=/; SameSite=Lax" + domain;
  } catch {}
  return memory;
}
