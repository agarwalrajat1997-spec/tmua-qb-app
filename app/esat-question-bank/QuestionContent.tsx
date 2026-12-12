import { questionMedia, type ESATDetail } from '@/lib/esat-bank';
import { MathHtml } from '@/src/tmua-studio/components/MathHtml';

export type QuestionBody = Pick<ESATDetail, 'prompt_html' | 'options' | 'page_assets' | 'option_table_headers'>;

export function QuestionContent({ q }: { q: QuestionBody }) {
  return <><MathHtml html={q.prompt_html} className="question-stem" />{questionMedia(q).map(asset => <figure className="esat-diagram" key={asset.url}><img src={asset.url} alt={asset.label} loading="lazy" /><figcaption>{asset.label !== 'Question diagram' ? asset.label : ''}</figcaption></figure>)}</>;
}
export function OptionHeadings({ q }: { q: QuestionBody }) {
  if (!q.option_table_headers?.length) return null;
  return <p className="esat-option-headings"><strong>Each option lists, in order:</strong> {q.option_table_headers.map(h => `${h.label}${h.unit ? ` (${h.unit})` : ''}`).join('; ')}.</p>;
}
