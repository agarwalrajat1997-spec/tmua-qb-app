import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';

const css = new Proxy({}, { get: (_, key) => key === '__esModule' ? false : String(key) });
function load(file, imports = {}, extras = {}) {
  const code = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const context = vm.createContext({ exports: {}, require(name) {
    assert.ok(name in imports, `Unexpected dependency: ${name}`);
    return imports[name];
  }, ...extras });
  vm.runInContext(code, context);
  return context.exports;
}

const offer = load('lib/january-offer.ts');
assert.equal(offer.JANUARY_OFFER_PRICE, 119);
assert.equal(offer.JANUARY_USUAL_PRICE, 149);
assert.equal(offer.JANUARY_USUAL_PRICE - offer.JANUARY_OFFER_PRICE, 30);
assert.equal(offer.JANUARY_OFFER_SITTING, 'January 2027');
assert.notEqual(offer.JANUARY_TMUA_CHECKOUT, offer.JANUARY_ESAT_CHECKOUT);
for (const programme of ['tmua', 'esat']) {
  const url = new URL(offer.januaryCheckout(programme));
  assert.equal(url.searchParams.get('prefilled_promo_code'), 'HOLIDAY119');
  assert.equal(url.protocol, 'https:');
  assert.equal(url.hostname, 'buy.stripe.com');
}

const Banner = load('app/components/JanuaryAccessOffer.tsx', {
  'react/jsx-runtime': jsxRuntime,
  '@/lib/january-offer': offer,
  './JanuaryAccessOffer.module.css': css,
}).default;

for (const programme of ['tmua', 'esat']) {
  const html = renderToStaticMarkup(React.createElement(Banner, { programme }));
  assert.ok(html.includes(`Full ${programme.toUpperCase()} access`));
  assert.match(html, /£119/);
  assert.match(html, /<s>£149<\/s>/);
  assert.match(html, /Holiday Offer/);
  assert.doesNotMatch(html, /first 50|while available/i);
  assert.match(html, /Question Bank \+ Practice Test Series/);
  assert.doesNotMatch(html, /Your existing access is unchanged/);
  assert.ok(html.includes(offer.januaryCheckout(programme).replaceAll('&', '&amp;')));
  assert.doesNotMatch(html, /classes|mandatory|upgrade now|alertdialog/i);
}

const destinations = load('lib/auth/login-destination.ts', {}, { URL });
async function verifyLogin(next, programme) {
  let i = 0;
  const state = ['Student@Example.com', false, null, null];
  const calls = [];
  const Login = load('app/login/LoginClient.tsx', {
    react: { ...React, useEffect() {}, useMemo: fn => fn(), useState: () => [state[i++], () => {}] },
    'react/jsx-runtime': jsxRuntime,
    'next/navigation': { useRouter: () => ({ replace() {} }), useSearchParams: () => ({ get: key => key === 'next' ? next : null }) },
    '@/utils/supabase/browser': { supabaseBrowser: () => ({ auth: {
      signInWithOtp: async ({ email, options }) => {
        calls.push([email, options.emailRedirectTo]);
        return { error: null };
      }
    } }) },
    '@/lib/auth/login-destination': destinations,
    '@/lib/auth/login-error': { loginErrorMessage: () => 'Error' },
    './login.module.css': css,
  }, {
    window: { location: { origin: 'https://portal.invalid' } },
    fetch: async (url, request) => {
      calls.push([url, request.method, JSON.parse(request.body).next]);
      return { ok: true };
    },
  }).default;
  const tree = Login({ uiMark: 'login-test' });
  const html = renderToStaticMarkup(tree);
  assert.ok(html.includes('Sign in to ' + programme));
  assert.match(html, /trial or paid access/i);
  assert.equal(html.match(/<input\b/g)?.length, 1);
  assert.match(html, /type="email"/);
  assert.equal(html.match(/<button\b/g)?.length, 1);
  assert.match(html, /type="submit"[^>]*>Email my sign-in link/);
  assert.doesNotMatch(html, /Holiday Offer|£|buy\.stripe\.com|checkout|type="checkbox"/i);
  function findForm(node) {
    if (!node || typeof node !== 'object' || node.type === 'form') return node?.type === 'form' ? node : undefined;
    return React.Children.toArray(node.props.children).map(findForm).find(Boolean);
  }
  await findForm(tree).props.onSubmit({ preventDefault() {} });
  assert.deepEqual(calls, [
    ['/api/auth/login-intent', 'POST', next],
    ['student@example.com', 'https://portal.invalid/auth/callback'],
  ]);
}

for (const next of ['/esat', '/esat?section=bank', '/esat-question-bank', '/esat-practice-tests/tests/esat-mock-01/index.html']) {
  await verifyLogin(next, 'ESAT');
}
for (const next of ['/dashboard', '/dashboard?view=tmua', '/tmua-question-bank?page=2', '/practice-tests']) {
  await verifyLogin(next, 'TMUA');
}

for (const [file, programme] of [
  ['app/dashboard/DashboardClient.tsx', 'tmua'],
  ['app/esat/ESATDashboardClient.tsx', 'esat'],
]) {
  const source = readFileSync(file, 'utf8');
  assert.doesNotMatch(source, /JanuaryAccessOffer|JANUARY_\w+|&pound;119|£119/,
    `${programme.toUpperCase()} signed-in workspace must not advertise the acquisition offer`);
}
assert.doesNotMatch(readFileSync('app/layout.tsx', 'utf8'), /JanuaryAccessOffer/,
  'Offer is not globally injected into active tests, SAT or AMC');
console.log('PASS: £119 course links, single-field TMUA and ESAT sign-in, deep-link destinations, and promotion-free dashboards.');
