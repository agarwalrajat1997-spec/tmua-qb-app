// All analysis stays in the results tab. No names, scores or answers go to the access check.
(() => {
  'use strict';
  const exam = location.pathname.startsWith('/esat-') ? 'esat' : 'tmua';
  const test = location.pathname.split('/tests/')[1]?.split('/')[0].replace(/\.html$/, '');
  if (!test) return;

  const labels = {
    paper1: 'Paper 1', paper2: 'Paper 2', maths1: 'Mathematics 1', maths2: 'Mathematics 2',
    physics: 'Physics', chemistry: 'Chemistry', biology: 'Biology',
  };
  const topics = ['', 'Algebra & Functions', 'Sequences', 'Geometry', 'Graphs',
    'Exponentials and Logarithms', 'Trigonometry', 'Calculus', 'Logic',
    'Statistics & Probability', 'Number & Counting', 'Proofs'];

  // Primary bank topic IDs, in canonical question order (also used by the analysis
  // rows after a shuffle). Keep these aligned with the named papers. Untagged papers
  // and unexpected row formats use the published paper scores instead.
  const topicIds = {
    'p1-mock-01-algebra-sequences-functions-geometry':
      [1,1,1,1,1, 3,3,3,3,3, 3,3,3,2,1, 5,1,1,2,1],
    'p1-mock-02-graphs-trig-logs':
      [5,5,5,5,5, 4,6,6,6,4, 4,4,4,6,6, 6,6,6,6,6],
    'p1-mock-03-calculus': Array(20).fill(7),
    'p2-mock-04-logic-proofs':
      [8,8,8,11,8, 11,8,11,11,8, 11,8,11,8,11, 11,8,11,8,11],
    'p1-mock-05-all-topics':
      [1,1,1,3,2, 9,6,2,4,7, 1,1,10,2,7, 10,4,6,7,1],
    'p2-mock-06-all-topics':
      [8,1,8,8,11, 8,3,2,9,3, 1,1,3,9,9, 2,3,10,3,1],
    'full-mock-01-all-topics': [
      3,7,3,7,7, 1,1,4,1,6, 1,7,7,1,2, 7,5,6,1,3,
      9,1,10,7,9, 10,6,10,1,1, 2,1,2,3,9, 3,5,3,3,10,
    ],
    'full-mock-02-all-topics': [
      1,10,3,1,1, 3,2,1,1,3, 1,6,3,5,3, 1,1,2,4,2,
      1,8,8,10,1, 11,7,8,11,5, 10,1,8,7,10, 8,10,10,8,1,
    ],
    'tmua-2024-2025-challenging-mock': [
      7,1,7,1,3, 2,2,3,3,1, 3,1,10,3,2, 1,1,1,4,7,
      1,11,1,8,7, 8,10,8,7,11, 8,1,8,10,8, 7,3,10,1,3,
    ],
  };

  function score(label, node) {
    const key = label?.trim().toLowerCase().replace(/^esat\s+/, '').replace(/\s/g, '').replace(/^math(?:ematics)?s?/, 'maths');
    const match = node?.textContent.trim().match(/^(\d+)\s*\/\s*(\d+)$/);
    if (!Object.hasOwn(labels, key) || !match || +match[2] <= 0 || +match[1] > +match[2]) return;
    return { key, name: labels[key], right: +match[1], total: +match[2] };
  }

  function readResults() {
    const grid = document.querySelector('.finish-card .score-grid');
    if (grid) {
      if (grid.parentElement.querySelector('h1')?.textContent.trim() !== 'Test complete') return;
      const boxes = Array.from(grid.querySelectorAll('.score-box:not(.total)'));
      return { anchor: grid, scores: boxes.map(b => score(b.firstChild.textContent, b.querySelector('strong'))) };
    }
    const modules = document.querySelector('.result-grid');
    if (modules && exam === 'esat') {
      const cards = Array.from(modules.querySelectorAll('.result-mini'));
      return { anchor: modules, scores: cards.map(b => score(b.querySelector('h3')?.textContent, b.querySelector('div'))) };
    }
    if (exam !== 'tmua') return;
    const meta = document.querySelector('.result-card .result-meta');
    if (meta) {
      return {
        anchor: meta,
        scores: [score(test.startsWith('p2-') ? 'Paper 2' : 'Paper 1', document.querySelector('.result-card .result-score'))],
        rows: Array.from(document.querySelectorAll('.result-card .analysis-table tbody tr')),
      };
    }
    const headings = Array.from(document.querySelectorAll('h2')).filter(h => /^paper [12] analysis$/i.test(h.textContent.trim()));
    if (headings.length !== 2) return;
    return {
      anchor: headings[0].parentElement.previousElementSibling,
      scores: headings.map(h => score(h.textContent.trim().slice(0, 7), h.nextElementSibling?.querySelector('tr td:last-child'))),
      rows: headings.flatMap(h => Array.from(h.parentElement.querySelectorAll('table:last-child tbody tr'))),
    };
  }

  // Prefer the lowest accuracy on this attempt. More missed questions break ties.
  function weakestFirst(a, b) {
    return a.right / a.total - b.right / b.total || (b.total - b.right) - (a.total - a.right);
  }

  function missedTopics(rows, scores) {
    const ids = topicIds[test];
    if (!rows || !ids || ids.length !== rows.length) return [];
    const counts = new Map();
    let right = 0;
    for (const [index, row] of rows.entries()) {
      const status = row.lastElementChild?.textContent.trim();
      if (!['Correct', '✓', '✅', '—', '✗', '❌', 'Incorrect', 'Not attempted'].includes(status)) return [];
      const id = ids[index];
      if (!counts.has(id)) counts.set(id, { name: topics[id], key: 'topic' + id, right: 0, total: 0 });
      const item = counts.get(id);
      item.total++;
      if (['Correct', '✓', '✅'].includes(status)) { item.right++; right++; }
    }
    if (right !== scores.reduce((sum, s) => sum + s.right, 0)) return [];
    return Array.from(counts.values()).filter(s => s.total > s.right)
      .sort(weakestFirst);
  }

  function render(anchor, scores, missed, canPractise) {
    if (!anchor.isConnected || document.querySelector('.ts-mock-next')) return;
    const focus = missed[0] || scores[0];
    const perfect = focus.right === focus.total;
    const box = document.createElement('section');
    box.className = 'ts-mock-next';
    box.setAttribute('aria-label', 'Your next practice');
    function add(tag, content) {
      const node = document.createElement(tag);
      node.textContent = content;
      box.appendChild(node);
      return node;
    }
    const solutions = document.querySelector('iframe#solution-frame[src]');
    const label = missed.length ? 'topic' : exam === 'esat' ? 'module' : 'paper';
    add('span', perfect ? 'Full marks' : 'Your next step');
    add('h2', focus.name + ' · ' + focus.right + '/' + focus.total + ' correct');
    if (canPractise) {
      add('p', 'Five questions on ' + focus.name + '. Your results stay in this tab.');
      const action = perfect ? 'Try 5 more questions'
        : !missed.length && scores.length === 1 ? 'Practise ' + focus.name
        : 'Practise your weakest ' + label;
      const link = add('a', action);
      link.href = '/' + exam + '-question-bank?followup=' + focus.key;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    } else {
      add('p', perfect ? 'Check your method against the worked solutions.'
        : 'Review the questions you missed, then try them again without notes.');
    }
    if (solutions) {
      const review = add('a', 'See worked solutions');
      review.href = '#solution-frame';
      if (canPractise) review.className = 'ts-mock-review';
    }
    anchor.after(box);
  }

  let access;
  function update() {
    if (document.querySelector('.ts-mock-next')) return;
    const result = readResults();
    if (!result?.anchor || !result.scores.length || result.scores.some(s => !s)) return;
    const { anchor, scores, rows } = result;
    const topics = missedTopics(rows, scores);
    scores.sort(weakestFirst);
    if (!access) {
      const styles = document.createElement('link');
      styles.rel = 'stylesheet';
      styles.href = '/shared/mock-next.css';
      document.head.appendChild(styles);
      access = fetch('/api/student/mock-next?exam=' + exam, { cache: 'no-store' })
        .then(res => res.ok ? res.json() : null)
        .catch(() => null);
    }
    access.then(data => render(anchor, scores, topics, data?.bank === true));
  }

  // The results screen is replaced when a student switches papers or opens solutions.
  const markers = '.result-meta, .score-grid, .result-grid, h2';
  const observer = new MutationObserver(records => {
    if (records.some(r => Array.from(r.addedNodes).some(n => n.nodeType === 1 &&
        (n.matches(markers) || n.querySelector(markers))))) update();
  });
  observer.observe(document.documentElement, { subtree: true, childList: true });
  update();
})();
