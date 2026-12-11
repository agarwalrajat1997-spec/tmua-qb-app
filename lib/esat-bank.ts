/** ESAT presentation metadata. A display number must never become a save key. */
export type ESATQuestion = {
  qid: string;
  id?: string;
  display_order: number;
  db_display_order?: number;
  paper_question_number?: number;
  paper: string;
  topic: string;
  subtopic: string;
  difficulty: number;
  tags?: string[];
  aliases?: string[];
  content_version?: number;
  attempts_invalid_before?: string | null;
};

export type ESATDetail = ESATQuestion & {
  prompt_html: string;
  options: { label: string; html: string }[];
  answer: string;
  solution_html: string;
  nice_tip_html: string;
  option_table_headers?: { label: string; unit: string }[];
  page_assets?: (string | { url?: string; label?: string })[];
};

export const ESAT_MODULES = [
  'ESAT Mathematics 1', 'ESAT Mathematics 2', 'ESAT Physics', 'ESAT Chemistry', 'ESAT Biology',
] as const;

export function moduleLabel(paper: string) { return paper.replace(/^ESAT\s+/, ''); }
export function topicLabel(topic: string) {
  return topic.replace(/^\s*\d+[_\s]+/, '').replaceAll('_', ' ').replaceAll('&amp;', '&');
}
export function topicKey(q: Pick<ESATQuestion, 'paper' | 'topic'>) {
  return JSON.stringify([q.paper, q.topic]);
}
export function topicRank(topic: string) {
  return Number(topic.match(/^\s*[PCB]?\s*(\d+)/i)?.[1] ?? 999);
}
export function compareTopics(a: string, b: string) {
  return topicRank(a) - topicRank(b) || a.localeCompare(b, undefined, { numeric: true });
}
export function sortESATQuestions(questions: readonly ESATQuestion[]) {
  return [...questions].sort((a, b) => Number(a.difficulty || 99) - Number(b.difficulty || 99)
    || a.display_order - b.display_order || a.qid.localeCompare(b.qid));
}
export type ESATFilters = {
  module: string; topic: string; subtopic: string; difficulty: string; status: string; search: string;
};
type Progress = { selected_answer?: string | null; status?: string | null; flagged?: boolean };
export function hasAttempt(p?: Progress) {
  return !!p?.selected_answer || ['correct', 'wrong', 'incorrect', 'answered', 'attempted'].includes(p?.status || '');
}
export function progressLabel(p?: Progress) {
  return p?.status === 'correct' ? 'Correct' : ['wrong', 'incorrect'].includes(p?.status || '') ? 'Needs review' : hasAttempt(p) ? 'Attempted' : 'Not attempted';
}
export function filterESATQuestions(questions: readonly ESATQuestion[], progress: Record<string, Progress>, f: ESATFilters) {
  const query = f.search.trim().toLocaleLowerCase();
  return sortESATQuestions(questions.filter(q => {
    const p = progress[q.qid];
    return (f.module === 'all' || q.paper === f.module)
      && (f.topic === 'all' || topicKey(q) === f.topic)
      && (f.subtopic === 'all' || q.subtopic === f.subtopic)
      && (f.difficulty === 'all' || Number(q.difficulty) === Number(f.difficulty))
      && (f.status === 'all' || f.status === 'saved' && p?.flagged
        || f.status === 'correct' && p?.status === 'correct'
        || f.status === 'review' && ['wrong', 'incorrect'].includes(p?.status || '')
        || f.status === 'attempted' && hasAttempt(p) || f.status === 'unattempted' && !hasAttempt(p))
      && (!query || `${q.qid} ${q.paper} ${topicLabel(q.topic)} ${q.subtopic} ${(q.tags || []).join(' ')}`.toLocaleLowerCase().includes(query));
  }));
}

type ImportedSource = { original_question_text?: string; original_solution_text?: string };

/** The TeX importer pooled question and solution drawings in page_assets.
 * A genuine question figure can also be reused in the worked solution. */
export function importedPageAssets(
  assets: ESATDetail['page_assets'],
  solutionHtml: string,
  source?: ImportedSource,
) {
  const drawing = /\\(?:begin\{tikzpicture\}|includegraphics\b)|<img\b/i;
  if (!source?.original_question_text || drawing.test(source.original_question_text) ||
      !drawing.test(source.original_solution_text ?? '')) return assets ?? [];

  return (assets ?? []).filter(asset => {
    const url = typeof asset === 'string' ? asset : asset?.url;
    return url && !solutionHtml.includes(url);
  });
}

/** Keep supplemental diagrams separate from embedded question and option images. */
export function questionMedia(q: ESATDetail) {
  const seen = new Set<string>();
  return (q.page_assets || []).flatMap(asset => {
    const url = typeof asset === 'string' ? asset : asset?.url;
    if (!url || !/^https?:\/\/|^\/(?!\/)/i.test(url) || seen.has(url)) return [];
    if (q.prompt_html.includes(url) || q.options.some(o => o.html.includes(url))) return [];
    seen.add(url);
    return [{ url, label: typeof asset === 'string' ? 'Question diagram' : asset.label || 'Question diagram' }];
  });
}

export function normalizeESATDetail(q: ESATDetail, meta: ESATQuestion): ESATDetail {
  if (q.qid !== meta.qid || meta.id && q.id !== meta.id) throw new Error('This question does not match the selected question. Please reload.');
  return { ...q, options: Array.isArray(q.options) ? q.options.map(o => ({
    label: String(o.label).trim(),
    // A legacy importer put a bare "." or "()" before some picture-only options.
    html: String(o.html || '').replace(/^\s*(?:\.|\(\s*\))\s*(?=(?:<p>\s*)?<img\b)/i, ''),
  })) : [],
    answer: String(q.answer || '').trim().toUpperCase(), nice_tip_html: String(q.nice_tip_html || ''), solution_html: String(q.solution_html || '') };
}
