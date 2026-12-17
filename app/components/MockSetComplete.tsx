'use client';

import { useEffect, useState } from 'react';
import { januaryCheckout, JANUARY_OFFER_PRICE } from '@/lib/january-offer';
import styles from './MockSetComplete.module.css';

type Access = { practice: boolean; bank: boolean; trial: boolean };

export default function MockSetComplete({ exam, correct }: { exam: 'tmua' | 'esat'; correct: number }) {
  const [access, setAccess] = useState<Access>();
  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/student/mock-next?exam=' + exam, { cache: 'no-store', signal: controller.signal })
      .then(res => res.ok ? res.json() : undefined)
      .then(value => { if (!controller.signal.aborted) setAccess(value); })
      .catch(() => { /* The practice result still stands if access cannot be verified. */ });
    return () => controller.abort();
  }, [exam]);

  const full = exam.toUpperCase();
  const number = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('nextMock') === '2' ? 2 : 1;
  const next = exam === 'tmua' ? '/practice-tests/tests/full-mock-0' + number + '-all-topics.html' : '/esat?section=practice';
  const preview = exam === 'tmua' ? 'TMUA Full Mock ' + number + ' · Two papers of 20 questions, 75 minutes each.'
    : 'ESAT · Choose your three modules and practise with 40 minutes per module.';
  return <section className={styles.card} aria-label="Practice set complete">
    <span className={styles.label}>Practice set complete</span>
    <h2 role="status">{correct} of 5 correct</h2>
    <p>{correct === 5 ? 'Try a timed mock to check your pace.' : 'Review the worked solutions above, then try the questions you missed without hints.'}</p>
    {access?.bank && (access.practice || access.trial) && <>
      <p className={styles.preview}><strong>Next mock</strong> {preview}</p>
      {access.trial && <p>Full {full} access includes the Question Bank and Practice Test Series for one year. One payment of £{JANUARY_OFFER_PRICE}.</p>}
      <div className={styles.links}>
        {access.trial && <a className={styles.primary} href={januaryCheckout(exam)} target="_blank" rel="noopener noreferrer">Get full {full} access · £{JANUARY_OFFER_PRICE}</a>}
        {access.practice && <a href={next} target="_blank" rel="noopener noreferrer">{exam === 'tmua' ? 'Open next mock' : 'Choose next mock'}</a>}
        {access.trial && <a href={'https://www.thrivingscholars.com/' + exam + '?share=parent#january-offer'} target="_blank" rel="noopener noreferrer">Share course with a parent</a>}
      </div>
    </>}
  </section>;
}
