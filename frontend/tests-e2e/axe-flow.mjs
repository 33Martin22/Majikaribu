// Accessibility scan of the ordering flow states (choices made, step 2, step 3, phone bar).
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
const axeSrc = readFileSync('/home/user/qa/node_modules/axe-core/axe.min.js', 'utf8');
const B = 'http://localhost:4173';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const scan = async (p, name) => { await p.addScriptTag({ content: axeSrc }); const v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => `${x.id}: ${x.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' ; ')}`)); console.log(name, v.length ? v : 'OK'); };
for (const [w, h] of [[1280, 900], [390, 844]]) {
  const p = await browser.newPage({ viewport: { width: w, height: h } });
  await p.goto(B + '/login'); await p.evaluate(() => localStorage.clear());
  await p.goto(B + '/login'); await p.fill('#email', 'wanjiku@example.com'); await p.fill('#password', 'maji1234');
  await p.getByRole('button', { name: 'Log in', exact: true }).click(); await p.waitForURL(/\/app$/);
  await p.goto(B + '/shops/1'); await p.waitForTimeout(800);
  await p.getByRole('button', { name: 'Choose 20 L refill' }).click();
  await p.getByRole('button', { name: 'Choose 10 L with new bottle' }).click();
  await p.waitForTimeout(400); await scan(p, `${w} shop with choices`);
  if (w < 500) { await p.getByRole('button', { name: /2 items/ }).click(); await scan(p, `${w} phone sheet open`); await p.screenshot({ path: 'v3/phone-order-bar.png' }); }
  await p.getByRole('button', { name: /Continue to delivery/ }).first().click(); await p.waitForURL('**/app/checkout'); await p.waitForTimeout(800);
  await scan(p, `${w} step 2`);
  await p.getByRole('button', { name: /Review order/ }).first().click(); await p.waitForTimeout(500);
  await scan(p, `${w} step 3`);
  if (w < 500) await p.screenshot({ path: 'v3/phone-review.png', fullPage: true });
  await p.close();
}
await browser.close();
