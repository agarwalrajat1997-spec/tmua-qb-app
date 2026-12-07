import { supabaseServer } from '@/utils/supabase/server';
import { withServiceTimeout, isMissingSession } from '@/lib/auth/service-recovery';
import { json } from '../_server';

export async function requireESATAdmin() {
  try {
    const supabase = await supabaseServer();
    const { data: { user }, error } = await withServiceTimeout(supabase.auth.getUser());
    if (error && !isMissingSession(error)) throw error;
    if (!user?.email) return { ok: false as const, response: json({ ok: false, error: 'Sign in to continue.' }, 401) };
    const allowed = new Set(['agarwalrajat1997@gmail.com', ...(process.env.ESAT_QB_ADMIN_EMAILS || '').split(',')].map(s => s.trim().toLowerCase()).filter(Boolean));
    if (!user.email_confirmed_at || !allowed.has(user.email.toLowerCase())) return { ok: false as const, response: json({ ok: false, error: 'Administrator access required.' }, 403) };
    return { ok: true as const, user, email: user.email.toLowerCase() };
  } catch {
    return { ok: false as const, response: json({ ok: false, error: 'Authentication temporarily unavailable.' }, 503) };
  }
}
