import { adminClient, json } from '../../_server';
import { requireESATAdmin } from '../_server';
import { after } from 'next/server';
import { notifyESATReport } from '@/lib/server/esat-report-notification';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: Request) {
  const access = await requireESATAdmin();
  if (!access.ok) return access.response;
  const params = new URL(req.url).searchParams;
  const page = Math.max(0, Math.min(10000, Number(params.get('page')) || 0));
  const status = params.get('status') || 'open';
  if (!['all','open','investigating','resolved','dismissed'].includes(status)) return json({ ok: false, error: 'Invalid status.' }, 400);
  let query = adminClient().from('esat_question_reports').select('*', { count: 'exact' }).order('created_at', { ascending: false }).order('id').range(page * 50, page * 50 + 49);
  if (status !== 'all') query = query.eq('status', status);
  const { data, error, count } = await query.retry(false);
  if (error) return json({ ok: false, error: 'Reports temporarily unavailable.' }, 503);
  return json({ ok: true, admin_email: access.email, reports: data, total: count, page });
}

export async function PATCH(req: Request) {
  const access = await requireESATAdmin();
  if (!access.ok) return access.response;
  const body = await req.json().catch(() => null);
  if (!body || !/^[0-9a-f-]{36}$/i.test(body.id || '') || !['open','investigating','resolved','dismissed'].includes(body.status)
    || !Number.isFinite(Date.parse(body.updated_at)) || typeof body.resolution !== 'string' || body.resolution.length > 4000
    || typeof body.owner_email !== 'string' || body.owner_email.length > 254
    || (body.owner_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.owner_email))
    || (['resolved','dismissed'].includes(body.status) && body.resolution.trim().length < 5)) {
    return json({ ok: false, error: 'Provide a valid status, owner and a resolution note when closing a report.' }, 400);
  }
  const { data, error } = await adminClient().rpc('esat_update_question_report', {
    p_id: body.id, p_expected_updated_at: body.updated_at, p_actor_email: access.email,
    p_status: body.status, p_owner_email: body.owner_email.toLowerCase().trim(), p_resolution: body.resolution.trim(),
  });
  if (error) return json({ ok: false, error: 'Report update failed. Please retry.' }, 503);
  if (!data) return json({ ok: false, error: 'Another administrator changed this report. Refresh before editing.' }, 409);
  return json({ ok: true });
}

export async function POST(req: Request) {
  const access = await requireESATAdmin();
  if (!access.ok) return access.response;
  const body = await req.json().catch(() => null);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body?.id || '')) return json({ ok: false, error: 'Invalid report reference.' }, 400);
  after(() => notifyESATReport(adminClient(), body.id, true));
  return json({ ok: true });
}
