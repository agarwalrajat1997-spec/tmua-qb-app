import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { transformSync } from 'esbuild';

function moduleAt(file, dependencies = {}, globals = {}) {
  const module = { exports: {} };
  vm.runInNewContext(transformSync(readFileSync(file, 'utf8'), { loader: 'ts', format: 'cjs' }).code,
    { module, exports: module.exports, require: id => { assert(id in dependencies, id); return dependencies[id]; }, process: { env: {} }, console: { error() {} }, AbortSignal, Request, Response, ...globals });
  return module.exports;
}
const report = { id: '00000000-0000-4000-8000-000000000001', qid: 'ESAT-M1-0165', content_version: 2,
  report_text: '<img src=x onerror=alert(1)> Missing figure', created_at: '2026-12-07T10:00:00Z', notification_attempts: 1,
  question_snapshot: { prompt_html: '<p>Rotate the digit</p>', id: 'question-id', paper: 'Mathematics 1' }, context: {} };
let sends = 0, fail = false, claimed = false, updates = [], queued = [], saved = false, persistenceError = null, allowed = true;
const db = {
  async rpc(name, input) {
    if (name === 'esat_submit_question_report') { saved = !persistenceError; return { data: persistenceError ? null : { report_id: report.id }, error: persistenceError }; }
    assert.equal(name, 'esat_claim_report_notification'); assert.equal(input.p_id, report.id);
    if (claimed) return { data: null }; claimed = true; return { data: report };
  },
  from(table) { assert.equal(table, 'esat_question_reports'); return { update(patch) {
    updates.push(patch); const query = { eq: () => query, then: resolve => resolve({ error: null }) }; return query;
  } }; },
};
const notification = moduleAt('lib/server/esat-report-notification.ts', {}, { fetch: async (_url, options) => {
  sends++; const payload = JSON.parse(options.body), params = payload.template_params;
  assert.match(params.email_subject, /^ESAT/); assert.match(params.comment, /content version 2/);
  assert.match(params.prompt_preview, /Rotate the digit/); assert.equal(params.page_url, 'https://apps.thrivingscholars.com/esat-question-bank?qid=ESAT-M1-0165');
  assert(!params.comment.includes('<img')); return { ok: !fail, status: fail ? 500 : 200 };
} });
await notification.notifyESATReport(db, report.id); await notification.notifyESATReport(db, report.id);
assert.equal(sends, 1); assert.equal(updates.at(-1).notification_status, 'sent');
claimed = false; fail = true; await notification.notifyESATReport(db, report.id, true);
assert.equal(updates.at(-1).notification_status, 'failed');

const route = moduleAt('app/api/esat/qb/report/route.ts', {
  '../_server': { adminClient: () => db, json: (body, status = 200) => Response.json(body, { status }), requireESATAccess: async () => allowed ? { ok: true, user: { id: 'student' }, email: 'student@example.test' } : { ok: false, response: new Response(null, { status: 401 }) } },
  'next/server': { after: callback => { assert(saved, 'Notification must follow persistence'); queued.push(callback); } },
  '@/lib/server/esat-report-notification': notification,
});
const body = { qid: report.qid, report_text: 'Figure missing', request_id: report.id, content_version: 2 };
const post = value => route.POST(new Request('https://portal.test/api/esat/qb/report', { method: 'POST', body: JSON.stringify(value) }));
allowed = false; assert.equal((await post(body)).status, 401); assert.equal(queued.length, 0);
allowed = true; assert.equal((await post({ ...body, report_text: '' })).status, 400);
persistenceError = { code: 'P0429' }; assert.equal((await post(body)).status, 429); assert.equal(queued.length, 0);
persistenceError = { code: 'XX000' }; assert.equal((await post(body)).status, 503); assert.equal(queued.length, 0);
persistenceError = null; assert.equal((await post(body)).status, 200); assert.equal(queued.length, 1);
console.log('PASS: Durable reports precede notifications; denied/invalid/rate-limited/failed reports send nothing; claimed notifications deduplicate; provider failures stay retryable; ESAT context and safe prompt excerpts are present. No real email sent.');
