import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
const axeSrc = readFileSync('/home/user/qa/node_modules/axe-core/axe.min.js', 'utf8');
const BASE = process.env.BASE || 'http://localhost:4173';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const ROUTES = {
  guest: ['/', '/about', '/login', '/register', '/shops', '/shops/1', '/shops/1/products/4'],
  'wanjiku@example.com': ['/app', '/app/orders', '/app/orders/17', '/app/schedules', '/app/schedules/new', '/app/payments', '/app/addresses', '/app/profile'],
  'otieno@example.com': ['/shop', '/shop/orders', '/shop/orders/16', '/shop/products', '/shop/sales', '/shop/profile'],
  'brian@example.com': ['/rider', '/rider/deliveries/17', '/rider/history', '/rider/profile'],
};
const summary = {};
await page.goto(BASE + '/'); await page.evaluate(() => localStorage.clear());
for (const [who, routes] of Object.entries(ROUTES)) {
  await page.evaluate(() => { localStorage.removeItem('mk_access_token'); });
  if (who !== 'guest') {
    await page.goto(BASE + '/login');
    await page.fill('#email', who); await page.fill('#password', 'maji1234');
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await page.waitForURL(/\/(app|shop|rider)$/);
  }
  for (const route of routes) {
    await page.goto(BASE + route); await page.waitForTimeout(1000);
    await page.addScriptTag({ content: axeSrc });
    const res = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, sample: v.nodes.slice(0, 2).map((x) => x.target.join(' ') + ' | ' + (x.any[0]?.message || '').slice(0, 120)) })));
    res.forEach((v) => { summary[v.id] = summary[v.id] || { impact: v.impact, pages: [], samples: new Set() }; summary[v.id].pages.push(route); v.sample.forEach((s) => summary[v.id].samples.add(s)); });
  }
}
for (const [id, v] of Object.entries(summary)) console.log(`${id} (${v.impact}) on ${v.pages.length} pages: ${v.pages.slice(0, 6).join(' ')}\n   ${[...v.samples].slice(0, 5).join('\n   ')}`);
if (!Object.keys(summary).length) console.log('No WCAG A/AA violations');
await browser.close();
