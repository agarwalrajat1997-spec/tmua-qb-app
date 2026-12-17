import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';

function moduleAt(path, imports = {}, globals = {}) {
  const compiled = ts.transpileModule(readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
    fileName: path, reportDiagnostics: true,
  });
  assert.equal(compiled.diagnostics.length, 0);
  const context = vm.createContext({ exports: {}, URLSearchParams, ...globals,
    require: name => {
      if (name === 'react/jsx-runtime') return jsx;
      assert.ok(name in imports, 'Unexpected dependency ' + name);
      return imports[name];
    },
  });
  vm.runInContext(compiled.outputText, context);
  return context.exports;
}

const directory = 'app/_components/tour/';
let index = 0, destination;
const location = { search: '', replace: path => { destination = path; } };
const tour = moduleAt(directory + 'PortalTour.tsx', {
  react: { useEffect() {}, useState: () => [{ viewer: 'learner', index }, state => { index = state.index; }] },
  './progress': {}, './steps': moduleAt(directory + 'steps.ts'),
  './Spotlight': { default: 'spotlight' }, './TourDemo': { default: 'demo' },
  './PortalTour.module.css': {},
}, { location });

const welcome = () => tour.usePortalTour('esat', 'learner', true, false, () => {}).overlay.props;
assert.equal(tour.usePortalTour('esat', 'learner', false, true, () => {}).overlay.props.onStart, undefined);
assert.equal(tour.usePortalTour('tmua', 'learner', true, true, () => {}).overlay.props.onStart, undefined);
welcome().onStart();
assert.equal(destination, '/esat-question-bank');
location.search = '?tourBank=1&qid=ESAT-M1-A';
welcome().onStart();
assert.equal(destination, '/esat-question-bank?qid=ESAT-M1-A');
welcome().onNext();
assert.equal(welcome().step, 2);
assert.equal(welcome().onStart, undefined);
welcome().onBack();
assert.equal(welcome().step, 1);

for (const [path, closed, wait] of [['/esat-question-bank', 0, true], ['/esat', 0, false], ['/esat-question-bank', 2, true]]) {
  const window = new EventTarget(), document = new EventTarget(), cleanup = [];
  let timer;
  const popup = moduleAt('app/_components/ErasableNotepadPopup.tsx', {
    react: { useState: () => [false, () => {}], useRef: current => ({ current }),
      useEffect: fn => cleanup.push(fn()) },
    'next/navigation': { usePathname: () => path },
    '@/lib/notepad-dismissals': { count: () => closed },
    '@/lib/erasable-notepad-popup': {}, './erasable-notepad-popup.module.css': {},
    '@/lib/tmua-final-reminder': {}, '@/lib/esat-final-reminder': {},
  }, { window, document, setTimeout: (_fn, delay) => { timer = delay; }, clearTimeout: () => { timer = undefined; } });
  popup.default({});
  window.dispatchEvent(new Event('focus'));
  window.dispatchEvent(new Event('online'));
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(timer, wait ? undefined : 1100);
  window.dispatchEvent(new Event('ts-esat-attempt-saved'));
  assert.equal(timer, closed >= 2 ? undefined : wait ? 12000 : 1100);
  for (const fn of cleanup) fn?.();
}
console.log('PASS: ESAT practice shortcut, tour alternative, deep links and guarded notepad display.');
