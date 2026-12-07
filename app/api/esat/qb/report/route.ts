import { adminClient, json, requireESATAccess } from '../_server';
import { after } from 'next/server';
import { notifyESATReport } from '@/lib/server/esat-report-notification';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(req: Request) {
  const access = await requireESATAccess();
  if (!access.ok) return access.response;
  const body = await req.json().catch(() => null);
  const qid = typeof body?.qid === 'string' ? body.qid.trim() : '';
  const reportText = typeof body?.report_text === 'string' ? body.report_text.trim() : '';
  if (!qid || qid.length > 150 || reportText.length < 5 || reportText.length > 4000
    || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body?.request_id || '')) {
    return json({ ok: false, error: 'Choose a question and describe the problem in 5–4,000 characters.' }, 400);
  }
  const context = {
    selected_answer: String(body?.selected_answer || '').slice(0, 20),
    checked_status: String(body?.checked_status || '').slice(0, 40),
    displayed_content_version: Number.isSafeInteger(body?.content_version) ? body.content_version : null,
    question_url: `/esat-question-bank?qid=${encodeURIComponent(qid)}`,
  };
  const { data, error } = await adminClient().rpc('esat_submit_question_report', {
    p_user_id: access.user.id, p_user_email: access.email, p_qid: qid,
    p_request_id: body.request_id, p_report_text: reportText, p_context: context,
  });
  if (error) {
    if (error.code === 'P0429') return json({ ok: false, error: 'You have submitted 20 reports this hour. Please try again later.' }, 429);
    if (error.code === 'P0404') return json({ ok: false, error: 'This question has been retired. Reload the bank.' }, 404);
    if (error.code === '22023') return json({ ok: false, error: 'This report was already submitted. Reopen the form for a new report.' }, 409);
    console.error('ESAT report persistence failed', { code: error.code });
    return json({ ok: false, error: 'Your report could not be saved. Please retry.' }, 503);
  }
  after(() => notifyESATReport(adminClient(), data.report_id));
  return json({ ok: true, ...data });
}
