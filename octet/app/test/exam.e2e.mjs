// Exam practice, end to end in a browser: pick a chapter, sit it against the
// clock, answer every question, then read the marking back.
//
//   cargo build -p octet-api --features dev-server
//   node app/test/exam.e2e.mjs
//
// Needs Playwright (`npm i -g playwright`) and a Chromium it can launch.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');

const data = mkdtempSync(join(tmpdir(), 'octet-exam-'));
const port = String(4800 + Math.floor(Math.random() * 500));
const server = spawn(join(root, 'target/debug/octet-dev'), { env: { ...process.env, OCTET_DATA: join(data, 'octet.json'), PORT: port }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok, fail) => { server.stdout.once('data', ok); server.once('exit', () => fail(new Error('the dev server stopped'))); });

const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  page.on('pageerror', e => { throw e; });
  for (let i = 0; ; i++) {
    try { await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded', timeout: 8000 }); break; } catch (e) { if (i === 2) throw e; }
  }

  // The sets: every book, and every chapter that has something to ask.
  await page.click('[data-go="exam"]');
  await page.locator('#examIn .ex-book').first().waitFor();
  assert.equal(await page.locator('#examIn .ex-book:not(.ex-mock)').count(), 5, 'one section per book');
  assert.equal(await page.locator('#examIn .ex-mock').count(), 2, 'a mock for each version of the exam');
  assert.equal(await page.locator('#examIn .ex-mock').first().locator('.ex-dom').count(), 5, 'the newest first, with its five domains');
  const rows = page.locator('#examIn .ex-book:not(.ex-mock)').first().locator('.ex-row');
  assert.ok(await rows.count() > 10, 'the whole book, then its chapters');
  assert.match(await rows.first().innerText(), /The whole book/);
  assert.match(await rows.nth(1).innerText(), /question/, 'a chapter says how much it can ask');
  assert.equal(await page.locator('#examIn .ex-past').count(), 0, 'nothing sat yet, so no history');

  // A shorter sitting, so the test is quick: the clock follows the count.
  await page.click('.ex-seg button[data-count="10"]');
  await page.locator('.ex-seg button[data-count="10"][aria-pressed="true"]').waitFor();
  assert.match(await page.locator('.ex-len').first().innerText(), /10:00 on the clock/);

  // Sit chapter 5 of the first book.
  const chapter = page.locator('.ex-row[data-sit="itn/5"]');
  await chapter.click();
  await page.locator('.ex-sit').waitFor();
  assert.match(await page.locator('.ex-top').innerText(), /question 1 of 10/);
  assert.match(await page.locator('#exClock').innerText(), /^(10:00|9:5\d)$/, 'the clock is running');
  assert.ok(await page.locator('.ex-opts button').count() >= 2);
  assert.equal(await page.locator('.ex-item').count(), 0, 'no marking while the clock runs');

  // Answer all ten: pick an option with the keyboard, then Enter.
  for (let n = 1; n <= 10; n++) {
    assert.match(await page.locator('.ex-top').innerText(), new RegExp(`question ${n} of 10`));
    if (await page.locator('#exCmd').count()) await page.keyboard.type('show 1'); // digits type, they don't pick
    else {
      await page.keyboard.press('1');
      await page.locator('.ex-opts button[aria-pressed="true"]').first().waitFor();
    }
    await page.keyboard.press('Enter');
  }

  // The marking, wrong ones first, each linking back to the page that taught it.
  await page.locator('.ex-score').waitFor();
  const score = await page.locator('.ex-score b').innerText();
  assert.match(score, /^\d+%$/);
  assert.match(await page.locator('.ex-score p').innerText(), /of 10 on 5 /);
  // The verdict is upper-cased by CSS, so innerText comes back shouting.
  assert.match(await page.locator('.ex-score .verdict').innerText(), /^(PASS|NOT YET)$/i);
  assert.equal(await page.locator('.ex-item').count(), 10, 'every question comes back');
  const first = page.locator('.ex-item').first();
  assert.ok(await first.locator('li.right .m').count() >= 1, 'the right answer is marked');
  assert.ok(await first.locator('.hd a[data-open^="itn/05/"]').count() === 1, 'and links to its page');
  const bad = await page.locator('.ex-item.bad').count();
  if (bad && bad < 10) {
    const classes = await page.locator('.ex-item').evaluateAll(els => els.map(e => e.className));
    assert.deepEqual(classes.slice(0, bad).map(c => c.includes('bad')), Array(bad).fill(true), 'wrong ones come first');
  }

  // The weak-spot drill asks exactly what was missed, and a mock is weighted.
  await page.click('[data-go="exam"]');
  await page.locator('[data-sit="weak"]').click();
  await page.locator('.ex-sit').waitFor();
  assert.match(await page.locator('.ex-top').innerText(), /Weak spots · question 1 of \d+/);
  await page.click('[data-leave]');
  await page.click('[data-mock="50"]');
  await page.locator('[data-mock="50"][aria-pressed="true"]').waitFor();
  await page.locator('#examIn .ex-mock [data-sit]').first().click();
  await page.locator('.ex-sit').waitFor();
  assert.match(await page.locator('.ex-top').innerText(), /Mock exam, CCNA 200-301 v2\.0 · question 1 of 50/);
  assert.match(await page.locator('#exClock').innerText(), /^(60:00|59:5\d)$/);
  for (let n = 1; n <= 50; n++) await page.click('.ex-acts [data-step="1"]');
  await page.locator('.ex-score').waitFor();
  assert.equal(await page.locator('#examIn .ex-dom').count(), 5, 'the score is broken down by domain');

  // It was kept: the chapter now carries a mark, and the sitting is listed.
  await page.click('[data-go="exam"]');
  await page.locator('#examIn .ex-past').waitFor();
  assert.match(await page.locator('.ex-row[data-sit="itn/5"] .mark').innerText(), /^\d+%$/);
  assert.match(await page.locator('#examIn .ex-past li').nth(1).innerText(), /\d+%.*5 .*\/10.*today/s);

  // Progress gathers what has been read, passed and sat.
  await page.click('[data-go="progress"]');
  await page.locator('#progressIn .ex-book').first().waitFor();
  assert.match(await page.locator('#progressIn .lib-head p').innerText(), /0 of \d+ pages read, 0 of \d+ labs passed/);
  assert.equal(await page.locator('#progressIn .ex-past li').count(), 2);
  await page.click('[data-go="exam"]');
  await page.locator('#examIn .ex-book').first().waitFor();

  // Stopping a sitting abandons it rather than pausing it.
  await page.click('.ex-row[data-sit="itn/5"]');
  await page.locator('.ex-sit').waitFor();
  await page.click('[data-leave]');
  await page.locator('#examIn .ex-book').first().waitFor();
  assert.equal(await page.locator('#examIn .ex-past li').count(), 2, 'a stopped sitting is not recorded');

  // A sitting feeds the rest of Octet: every question becomes a review card
  // (none due yet, since a wrong one comes back in ten minutes), and each
  // wrong answer is filed under "Things I got wrong" with the right answer.
  const wrongCount = await page.locator('[data-col="wrong"] .n').innerText();
  assert.ok(+wrongCount > 0, `wrong answers were filed, got "${wrongCount}"`);
  await page.click('[data-col="wrong"]');
  await page.locator('#colBlocks').waitFor();
  assert.match(await page.locator('#colBlocks').innerText(), /The answer is/, 'each one keeps the right answer');

  console.log(`exam practice: all checks passed (scored ${score})`);
} finally {
  await browser.close();
  server.kill();
  rmSync(data, { recursive: true, force: true });
}
