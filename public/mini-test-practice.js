// Adds a plan to completed reports only. Scoring, saved attempts, downloads and emails stay independent.
(() => {
  'use strict';

  function practicePlan(report) {
    const questions = report.sections.flatMap(section => section.questions.map(q => ({ ...q, paper: section.name })));
    if (!questions.length) return "";
    const missed = questions.filter(q => q.result !== "Correct");
    const blank = questions.every(q => q.result === "Unanswered");
    const timed = questions.some(q => q.seconds > 0);
    const focus = (missed.length ? missed : questions)
      .sort((a, b) => Number(a.result === "Unanswered") - Number(b.result === "Unanswered") || b.seconds - a.seconds)
      .slice(0, missed.length && !blank ? 3 : 1);
    const course = "https://www.thrivingscholars.com/" + EXAM.toLowerCase();
    const title = blank ? "Start with one question" : missed.length ? "What to practise next" : "Every answer correct";
    const tip = blank ? "Try the first question without a timer, then check the worked solution." :
      !missed.length ? (timed ? "Revisit the question that took you longest. Can you find a shorter method?" : "Try another approach to this question, then practise under timed conditions.") :
      "Try again before checking the solution. Then practise five more questions on " + escapeHtml(focus[0].topic) + " in the Question Bank.";
    return `<section class="recommendations next-practice" aria-label="Suggested practice">
      <h2>${title}</h2><p>${tip}</p>
      <div class="review-choices">${focus.map(q => {
        const label = `<span>${escapeHtml(q.paper)} · Q${q.number} · ${escapeHtml(q.topic)}</span><small>${q.result === "Correct" ? readableTime(q.seconds) : q.result}</small>`;
        return `<button type="button" data-solution="review-${escapeHtml(q.id)}">${label}<b aria-hidden="true">↓</b></button>`;
      }).join("")}</div>
      <div class="continue-practice">
        <a href="${course}#free-trial" target="_blank" rel="noopener noreferrer">Try ${EXAM} free for 48 hours ↗</a>
        <a href="${course}#january-offer" target="_blank" rel="noopener noreferrer">Full access · £119 ↗</a>
        <a href="${course}?share=parent#january-offer" target="_blank" rel="noopener noreferrer">Share with a parent ↗</a>
      </div><p class="small muted practice-scope">${EXAM === "ESAT" ? "The ESAT trial includes the Question Bank and classes area. Full mocks require paid access." : "The TMUA trial includes the Question Bank and Practice Tests."} Full access includes both the Question Bank and Practice Test Series for one year, paid once. Live classes are separate.</p>
    </section>`;
  }

  const results = document.getElementById('results');
  if (!results) return;

  function addPlan() {
    const original = results.querySelector('.recommendations:not(.next-practice)');
    if (!original || state?.phase !== 'results') return;
    const report = rawReport();
    const questions = report.sections.flatMap(section => section.questions);
    const solutions = results.querySelectorAll('.solutions details.review-answer');
    if (!questions.length || questions.length !== solutions.length) return;
    const template = document.createElement('template');
    template.innerHTML = practicePlan(report);
    const plan = template.content.firstElementChild;
    const reviews = new Map(questions.map((q, i) => ['review-' + q.id, solutions[i]]));
    for (const button of plan.querySelectorAll('[data-solution]')) {
      button.addEventListener('click', () => {
        const solution = reviews.get(button.dataset.solution);
        if (!solution) return;
        solution.open = true;
        solution.querySelector('summary').focus({ preventScroll: true });
        solution.scrollIntoView({ block: 'start' });
      });
    }
    original.replaceWith(plan);
  }

  // Handle newly completed, restored and built-in preview reports.
  new MutationObserver(addPlan).observe(results, { childList: true });
  addPlan();
})();
