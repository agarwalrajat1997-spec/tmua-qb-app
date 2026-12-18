import './bank-loading.css';

export default function BankLoading({ exam }: { exam: 'tmua' | 'esat' }) {
  const esat = exam === 'esat';
  return (
    <section className="bank-loading" role="status" aria-live="polite">
      <video className="bank-loading-mascot" autoPlay loop muted playsInline aria-hidden="true"
        poster="/tmua-studio/brand/thinking.png">
        <source src="/tmua-studio/brand/thinking.webm" type="video/webm" />
        <source src="/tmua-studio/brand/thinking.mp4" type="video/mp4" />
      </video>
      <span className="bank-loading-spinner" aria-hidden="true" />
      <h1>{esat ? 'Getting your ESAT question bank ready' : 'Getting your question bank ready'}</h1>
      <p>{esat ? 'Loading your modules and saved progress…' : 'Loading your questions and saved progress…'}</p>
    </section>
  );
}
