import type { SupabaseClient } from '@supabase/supabase-js';

const escape = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export function reportEmailParams(report: any) {
  const snapshot = report.question_snapshot || {};
  const prompt = String(snapshot.prompt_html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 1500);
  const pageUrl = `https://apps.thrivingscholars.com/esat-question-bank?qid=${encodeURIComponent(report.qid)}`;
  const message = `ESAT question report ${report.id}\nQuestion: ${report.qid} · content version ${report.content_version}\n${prompt}\n\n${report.report_text}\n\n${pageUrl}`;
  return {
    to_email: 'rajat.agarwal@thrivingscholars.com', exam_name: 'ESAT',
    email_subject: `ESAT question report · ${report.qid} · ${report.id}`,
    report_message: escape(message), comment: escape(message),
    question_label: escape(report.qid), question_number: escape(snapshot.paper_question_number || ''),
    display_order: escape(snapshot.display_order), qid: escape(report.qid), question_id: escape(snapshot.id),
    paper: escape(snapshot.paper), topic: escape(snapshot.topic), subtopic: escape(snapshot.subtopic), difficulty: escape(snapshot.difficulty),
    prompt_preview: escape(prompt), question_prompt: escape(prompt), prompt_html: escape(prompt),
    content_version: String(report.content_version), report_id: report.id, renderer_version: 'esat-mathhtml-20261207',
    selected_answer: escape(report.context?.selected_answer), checked_status: escape(report.context?.checked_status),
    page_url: pageUrl, submitted_at: report.created_at,
  };
}

// Email failures cannot discard a saved report. Administrators may retry
// failed sends or a send abandoned for more than ten minutes.
export async function notifyESATReport(db: SupabaseClient, id: string, retry = false) {
  const { data: report, error } = await db.rpc('esat_claim_report_notification', { p_id: id, p_retry: retry });
  if (error || !report) return;
  let sent = false;
  try {
    const payload: Record<string, unknown> = {
      service_id: process.env.EMAILJS_REPORT_SERVICE_ID || 'service_5l4w8x2',
      template_id: process.env.EMAILJS_ESAT_REPORT_TEMPLATE_ID || 'template_z2l4lf8',
      user_id: process.env.EMAILJS_PUBLIC_KEY || '9jjn3yBHl6S88hITy',
      template_params: reportEmailParams(report),
    };
    if (process.env.EMAILJS_PRIVATE_KEY) payload.accessToken = process.env.EMAILJS_PRIVATE_KEY;
    const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://www.thrivingscholars.com' },
      body: JSON.stringify(payload), cache: 'no-store', signal: AbortSignal.timeout(8000),
    });
    sent = response.ok;
    if (!sent) console.error('ESAT report notification failed', { status: response.status, report_id: id });
  } catch { console.error('ESAT report notification unavailable', { report_id: id }); }
  const result = await db.from('esat_question_reports').update({
    notification_status: sent ? 'sent' : 'failed', notified_at: sent ? new Date().toISOString() : null,
  }).eq('id', id).eq('notification_attempts', report.notification_attempts);
  if (result.error) console.error('ESAT notification status could not be saved', { report_id: id });
}
