'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { MathHtml } from '@/src/tmua-studio/components/MathHtml';
import '../esat-bank.css';
import './reports.css';

type Report = {
  id: string; qid: string; content_version: number; user_email: string; report_text: string;
  status: string; owner_email: string | null; resolution: string; created_at: string; updated_at: string;
  notification_status: string; notification_started_at: string | null;
  question_snapshot: { prompt_html: string; options: { label: string; html: string }[]; answer: string; solution_html: string };
};
const statuses = ['open','investigating','resolved','dismissed'];

function ReportCard({ report, refresh }: { report: Report; refresh: () => void }) {
  const [status, setStatus] = useState(report.status);
  const [owner, setOwner] = useState(report.owner_email || '');
  const [resolution, setResolution] = useState(report.resolution);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  async function retryNotification() {
    setSaving(true); setMessage('');
    try {
      const response = await fetch('/api/esat/qb/admin/reports', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(20000), body: JSON.stringify({ id: report.id }) });
      if (!response.ok) throw Error('Could not queue email. Please retry.');
      setMessage('Email queued. Refresh reports shortly to check delivery.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Email could not be queued.'); }
    finally { setSaving(false); }
  }
  async function save(event: FormEvent) {
    event.preventDefault(); setSaving(true); setMessage('');
    try {
      const response = await fetch('/api/esat/qb/admin/reports', { method: 'PATCH', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(20000),
        body: JSON.stringify({ id: report.id, updated_at: report.updated_at, status, owner_email: owner, resolution }) });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || 'Could not update report.');
      refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not update report.'); }
    finally { setSaving(false); }
  }
  return <article className="esat-report-card">
    <h2>{report.qid} · version {report.content_version}</h2>
    <p>{report.user_email} · {new Date(report.created_at).toLocaleString()}</p>
    <p className="report-comment">{report.report_text}</p>
    <p>Email notification: {report.notification_status}{report.notification_status !== 'sent' && (report.notification_status !== 'sending' || Date.parse(report.notification_started_at || '') < Date.now() - 600000) && <button disabled={saving} onClick={() => void retryNotification()}>Retry email notification</button>}</p>
    <p><small>Reference: {report.id}</small> · <a href={`/esat-question-bank?qid=${encodeURIComponent(report.qid)}`}>Open current question</a></p>
    <details><summary>Question as reported</summary><MathHtml html={report.question_snapshot.prompt_html} />
      {report.question_snapshot.options.map(option => <div key={option.label}><strong>{option.label}</strong> <MathHtml html={option.html} /></div>)}
      <p>Answer key: {report.question_snapshot.answer}</p><MathHtml html={report.question_snapshot.solution_html} />
    </details>
    <form onSubmit={event => void save(event)}>
      <label>Status<select value={status} onChange={event => setStatus(event.target.value)}>{statuses.map(s => <option key={s}>{s}</option>)}</select></label>
      <label>Owner email<input type="email" value={owner} maxLength={254} onChange={event => setOwner(event.target.value)} /></label>
      <label>Investigation / resolution<textarea value={resolution} maxLength={4000} rows={3} required={status === 'resolved' || status === 'dismissed'} minLength={status === 'resolved' || status === 'dismissed' ? 5 : undefined} onChange={event => setResolution(event.target.value)} /></label>
      <button disabled={saving}>{saving ? 'Saving…' : 'Save update'}</button><span role="status">{message}</span>
    </form>
  </article>;
}

export default function ESATReports() {
  const [status, setStatus] = useState('open');
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [reports, setReports] = useState<Report[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const refresh = useCallback(() => setRevision(v => v + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    void fetch(`/api/esat/qb/admin/reports?status=${status}&page=${page}`, { credentials: 'same-origin', cache: 'no-store', signal: controller.signal })
      .then(async response => { const result = await response.json(); if (!response.ok) throw Error(result.error); return result; })
      .then(result => { setReports(result.reports); setTotal(result.total); })
      .catch(error => { if (!controller.signal.aborted) setError(error.message || 'Reports could not load.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [status, page, revision]);
  return <main className="esat-reports"><h1>ESAT question reports</h1><p>Review student reports against the question version they saw. Closing a report requires a resolution note.</p>
    <nav><a href="/esat-question-bank">Question bank</a> · <a href="/esat-login">Sign in</a></nav>
    <label>Show<select value={status} onChange={event => { setStatus(event.target.value); setPage(0); }}>{['all', ...statuses].map(s => <option key={s}>{s}</option>)}</select></label>
    <button onClick={refresh}>Refresh reports</button><button onClick={() => window.dispatchEvent(new Event('ts-retry-math'))}>Retry math formatting</button>
    {error ? <p role="alert">{error}</p> : loading ? <p role="status">Loading reports…</p> : <>
      <p>{total} reports · page {page + 1}</p>
      {reports.map(report => <ReportCard key={`${report.id}:${report.updated_at}`} report={report} refresh={refresh} />)}
      {!reports.length && <p>No reports in this view.</p>}
      <button disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</button><button disabled={(page + 1) * 50 >= total} onClick={() => setPage(p => p + 1)}>Next</button>
    </>}
  </main>;
}
