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
  const context = vm.createContext({ exports: {}, URL, URLSearchParams, ...globals,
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
const entry = moduleAt('lib/portal-tour-entry.ts');
const tour = readFileSync(directory + 'PortalTour.tsx','utf8');
const spotlight = readFileSync(directory + 'Spotlight.tsx','utf8');
for(const dashboard of ['dashboard/DashboardClient', 'esat/ESATDashboardClient']){
  const source = readFileSync('app/'+dashboard+'.tsx','utf8');
  assert.ok(source.includes('active === "resources" && !tour.overlay'));
  assert.ok(source.includes('tour.pending') && source.includes('{tour.overlay}'));
  assert.doesNotMatch(source,/Take a tour|tour\.start/);
}
assert.ok(tour.includes('needsTour(') && tour.includes('skipTour('));
assert.ok(spotlight.includes('data-tour-skip') && spotlight.includes('Skip tour'));
assert.doesNotMatch(spotlight,/Finish/);
const link = '/esat-question-bank?qid=ESAT-M1-A';
assert.equal(entry.returnAfterTour('esat','?afterTour='+encodeURIComponent(link)),link);
assert.equal(entry.returnAfterTour('tmua','?afterTour='+encodeURIComponent(link)),null);

// The resource tab alone mounts the portal popup and waits for the tour to close.
for (const [path, forcePortal, closed, expected] of [
  ['/esat-question-bank',false,0,undefined], ['/esat',false,0,undefined],
  ['/esat',true,0,1100], ['/esat',true,2,undefined],
]) {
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
  popup.default({forcePortal});
  window.dispatchEvent(new Event('focus'));
  window.dispatchEvent(new Event('online'));
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(timer, expected);
  window.dispatchEvent(new Event('ts-esat-attempt-saved'));
  assert.equal(timer, expected);
  for (const fn of cleanup) fn?.();
}
console.log('PASS: automatic walkthrough, Skip tour, deep links and guarded notepad display.');
