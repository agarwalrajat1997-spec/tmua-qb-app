// Two independent browsers exercise the real UI. Cloud/AI transports are isolated
// fixtures. Run the real server JPEG decoder before the desktop imports a photo.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { require as requireTS } from 'tsx/cjs/api';

const { validatePhoneImage } = requireTS('../lib/tmua-studio-server/phone-uploads.ts', import.meta.url);

const base = process.env.STUDIO_TEST_URL || 'http://127.0.0.1:8450';
const out = process.env.STUDIO_TEST_OUTPUT || path.resolve('test-results/phone-upload');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
const desktop = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
let session, received = false, reviewBody;
const cloud = new Map(), pageErrors = [];
async function intercept(route) {
  const request = route.request(), url = new URL(request.url());
  const body = request.method() === 'GET' ? {} : request.postDataJSON();
  const action = body.action || url.searchParams.get('action');
  const send = (value, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(value) });
  if (url.pathname.endsWith('/phone-upload')) {
    assert.equal(request.headers().authorization, `Bearer ${session.token}`);
    if (request.method() === 'POST') {
      const clean = await validatePhoneImage(body.image);
      session.image = clean.image;
      session.state = 'uploaded';
    }
    return send({ state: session.state, expiresAt: session.expiresAt });
  }
  if (action === 'phone-create') {
    session = { id: randomUUID(), token: randomBytes(32).toString('base64url'), expiresAt: new Date(Date.now() + 900000).toISOString(), state: 'waiting' };
    return send(session);
  }
  if (action === 'phone-status') return send(session);
  if (action === 'phone-finish') { received = true; session.state = 'received'; session.image = undefined; return send({ ok: true }); }
  if (action === 'phone-cancel') return send({ ok: true });
  if (action === 'notebook') {
    const key = body.key || url.searchParams.get('key');
    if (request.method() === 'PUT') cloud.set(key, { version: body.baseVersion + 1, value: body.value, updatedAt: Date.now() });
    return send(cloud.get(key) || { version: 0 });
  }
  if (action === 'review') {
    reviewBody = body;
    return send({ revision: body.revision, summary: 'Photo working received for review.', lines: [], firstErrorLine: null, nextStep: 'Check each step of your method.', coverage: 'complete' });
  }
  if (action === 'question') {
    const response = await route.fetch();
    return send({ ...await response.json(), configured: true });
  }
  return route.continue();
}
await desktop.route('**/api/tmua/studio**', intercept);
await phone.route('**/api/tmua/studio**', intercept);
const page = await desktop.newPage(), mobile = await phone.newPage();
for (const tab of [page, mobile]) { tab.setDefaultTimeout(30000); tab.on('pageerror', e => pageErrors.push(e.message)); }
const image = await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="850" height="600"><rect width="850" height="600" fill="white"/><g fill="#253347" font-family="sans-serif" font-size="38"><text x="65" y="100">My working</text><text x="65" y="190">2x + 3 = 11</text><text x="65" y="270">2x = 8</text><text x="65" y="350">x = 4</text></g></svg>')).jpeg().toBuffer();
try {
  const catalogue = await (await fetch(`${base}/api/tmua/studio?action=catalogue`)).json();
  const qid = catalogue.questions[0].qid;
  await page.goto(`${base}/tmua-question-bank/studio?qid=${encodeURIComponent(qid)}`);
  await page.getByRole('button', { name: 'Add photo', exact: true }).click();
  await page.getByRole('img', { name: /Scan this QR code/ }).waitFor();
  await page.screenshot({ path: path.join(out, 'phone-upload-desktop.png') });
  assert.equal(await page.getByRole('button', { name: 'Choose photo', exact: true }).count(), 1);
  assert.equal(await page.getByRole('dialog').count(), 1);
  await mobile.goto(`${base}/studio-upload#${session.token}`);
  await mobile.getByRole('button', { name: 'Take a photo', exact: true }).waitFor();
  assert.equal(await mobile.locator('input[capture]').getAttribute('capture'), 'environment');
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await mobile.screenshot({ path: path.join(out, 'phone-upload-mobile.png'), fullPage: true });
  await mobile.locator('input[type=file]:not([capture])').setInputFiles({ name: 'working.jpg', mimeType: 'image/jpeg', buffer: image });
  await mobile.getByRole('button', { name: 'Send to my computer', exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await mobile.getByRole('heading', { name: 'Photo added to your pad', exact: true }).waitFor();
  assert.ok(received);
  const boardImage = page.locator('svg.ink-canvas image');
  assert.ok((await boardImage.getAttribute('href')).startsWith('data:image/jpeg;base64,'));
  await page.screenshot({ path: path.join(out, 'phone-upload-received.png') });
  // Undo/redo behave exactly like a computer photo upload.
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await boardImage.waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await boardImage.waitFor();
  await page.getByRole('button', { name: 'Submit working', exact: true }).click();
  await page.getByRole('button', { name: 'Submitted', exact: true }).waitFor();
  assert.ok(reviewBody?.image?.startsWith('data:image/'), 'AI receives the captured photo');
  assert.equal(reviewBody.qid, qid);
  assert.ok(reviewBody.regions?.length > 0, 'Photo ink is included in review regions');
  // A fresh visit still supports the original device file input.
  const regular = await desktop.newPage();
  await regular.goto(`${base}/tmua-question-bank/studio?qid=${encodeURIComponent(catalogue.questions[1].qid)}`);
  await regular.getByRole('button', { name: 'Add photo', exact: true }).click();
  await regular.locator('input[type=file]').setInputFiles({ name: 'device.jpg', mimeType: 'image/jpeg', buffer: image });
  await regular.getByRole('dialog').waitFor({ state: 'detached' });
  await regular.locator('svg.ink-canvas image').waitFor();
  await regular.getByRole('button', { name: 'Add photo', exact: true }).click();
  await regular.getByRole('img', { name: /Scan this QR code/ }).waitFor();
  await regular.setViewportSize({ width: 390, height: 844 });
  assert.equal(await regular.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await regular.screenshot({ path: path.join(out, 'phone-upload-dialog-mobile.png'), fullPage: true });
  await regular.getByRole('button', { name: 'Close photo upload', exact: true }).click();
  await mobile.goto(`${base}/studio-upload`);
  await mobile.getByRole('heading', { name: 'Open a new QR code', exact: true }).waitFor();
  assert.deepEqual(pageErrors, []);
  console.log('PASS: QR dialog, phone selection/send, automatic board import, receipt, undo/redo, AI payload, device upload, responsive layout, invalid link.');
} catch (error) {
  await page.screenshot({ path: path.join(out, 'phone-upload-debug-desktop.png') });
  await mobile.screenshot({ path: path.join(out, 'phone-upload-debug-mobile.png') });
  console.log({ state: session?.state, received, pageErrors, phoneText: await mobile.locator('body').innerText(), desktopText: (await page.locator('body').innerText()).slice(-1600) });
  throw error;
} finally { await browser.close(); }
