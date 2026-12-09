import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const sharedCss = readFileSync(new URL('../app/tmua-question-bank/bank.css', import.meta.url), 'utf8');
const esatCss = readFileSync(new URL('../app/esat-question-bank/esat-bank.css', import.meta.url), 'utf8');
const graph = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="720"><path d="M0 720L1200 0" stroke="black"/></svg>');
function options(tag, choiceClass, letterClass) {
  return ['A', 'B', 'C', 'D'].map(letter =>
    `<${tag} class="${choiceClass}"><span class="${letterClass}">${letter}</span><span class="option-value"><p><img src="${graph}" alt="Graph ${letter}"></p></span></${tag}>`
  ).join('');
}

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined });
try {
  const page = await browser.newPage();
  for (const bank of ['TMUA', 'ESAT']) {
    for (const viewportWidth of [1440, 390]) {
      await page.setViewportSize({ width: viewportWidth, height: 900 });
      await page.setContent(`<style>body{margin:0}${sharedCss}${bank === 'ESAT' ? esatCss : ''}</style>
        <div class="ts-qb-preview tmua-bank-root ${bank === 'ESAT' ? 'esat-bank-root' : ''}">
          <main class="ts-questionbank"><article class="question-card"><div class="question-layout">
            <div class="question-content"><div class="options-grid ${bank === 'ESAT' ? 'long-options' : ''}">${options('button', 'answer-option', 'answer-letter')}</div></div>
            <aside class="question-tools">Solution</aside>
          </div></article></main>
          <dialog class="qb-modal solution-modal ${bank === 'ESAT' ? 'esat-solution' : ''}">
            <div class="solution-interior"><div class="solution-workspace">
              <section class="solution-question-pane"><div class="solution-question-options">${options('div', 'solution-question-option', 'option-letter')}</div></section>
              <div class="solution-divider"></div><section class="solution-answer-pane"></section>
            </div></div>
          </dialog>
        </div>`);
      for (const [view, selector] of [['question', '.options-grid'], ['solution', '.solution-question-options']]) {
        if (view === 'solution') await page.locator('dialog').evaluate(dialog => dialog.showModal());
        const grid = page.locator(selector);
        await grid.locator('img').first().waitFor();
        const result = await grid.evaluate(el => {
          const pane = el.parentElement.getBoundingClientRect();
          const images = [...el.querySelectorAll('img')];
          return {
            columns: getComputedStyle(el).gridTemplateColumns.split(' ').length,
            contained: images.every(img => {
              const choice = img.closest('.answer-option, .solution-question-option').getBoundingClientRect();
              const rect = img.getBoundingClientRect();
              return img.naturalWidth === 1200 && rect.width > 100 && Math.abs(rect.height - rect.width * 0.6) < 1
                && choice.left >= pane.left - 1 && choice.right <= pane.right + 1
                && rect.left >= choice.left - 1 && rect.right <= choice.right + 1;
            }),
          };
        });
        assert(result.contained, `${bank} ${view} must show every graph inside its labelled choice at ${viewportWidth}px`);
        if (viewportWidth === 390 || view === 'question') {
          assert.equal(result.columns, viewportWidth === 390 ? 1 : 2, `${bank} ${view} column count`);
        }
      }
    }
  }
  console.log('Both banks keep complete, proportional image choices inside their question and solution panels.');
} finally {
  await browser.close();
}
