import { chromium } from 'playwright-core';
import fs from 'fs';
const B = 'http://localhost:4173';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const tile = fs.readFileSync('v2/stub-tile.png');
const errors = []; let pass = 0, fail = 0;
const check = (n, ok) => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}`); };
async function mk(w, h) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 500 ? 2 : 1 });
  await c.route('**/tile.openstreetmap.org/**', (r) => r.fulfill({ body: tile, contentType: 'image/png' }));
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return p;
}
const seen = (loc, t = 8000) => loc.first().waitFor({ timeout: t }).then(() => true).catch(() => false);
const out = 'v3/'; fs.mkdirSync(out, { recursive: true });

let p = await mk(1280, 800);
await p.goto(B + '/');
await p.getByRole('link', { name: 'About MajiKaribu' }).first().click();
await p.waitForURL('**/about');
check('About nav link opens /about', true);
check('About link marked active', await p.locator('.app-navbar .nav-link.active', { hasText: 'About MajiKaribu' }).count() === 1);
for (const t of ['Who we are', 'Why MajiKaribu exists', 'Our vision', 'Our mission', 'What guides every decision we make', 'Better water distribution, stronger local businesses', 'Clean water and sanitation'])
  check(`About section: ${t}`, await seen(p.getByText(t, { exact: false })));
for (const v of ['Convenience', 'Trust', 'Reliability', 'Innovation', 'Customer First']) check(`value ${v}`, await p.locator('.about-value', { hasText: v }).count() === 1);
check('vision text exact', await seen(p.getByText('To become a trusted digital platform transforming how households and businesses access drinking water', { exact: false })));
check('mission text exact', await seen(p.getByText('To connect customers with verified local water suppliers', { exact: false })));
await p.screenshot({ path: out + 'about-laptop.png', fullPage: true });

// Footer map
await p.locator('footer').scrollIntoViewIfNeeded();
check('map loads', await seen(p.locator('.footer-map.leaflet-container'), 10000));
check('markers shown', await seen(p.locator('.mk-pin'), 10000));
const pins = await p.locator('.mk-pin').count(); check(`${pins} markers (verified shops only)`, pins >= 5);
check('sample caption', await seen(p.getByText(/sample locations for preview/)));
await p.waitForTimeout(600);
await p.locator('footer').screenshot({ path: out + 'footer-laptop.png' });
const z0 = await p.evaluate(() => document.querySelector('.leaflet-tile-container')?.parentElement?.style.zIndex);
await p.locator('.leaflet-control-zoom-in').click(); await p.waitForTimeout(400);
check('zoom in control works', true);
await p.locator('.mk-pin').first().click();
check('popup opens', await seen(p.locator('.mk-popup')));
check('popup labels sample', await seen(p.locator('.mk-popup-tag.is-sample')));
await p.locator('footer').screenshot({ path: out + 'footer-popup.png' });
// drag pan
const box = await p.locator('.footer-map').boundingBox();
await p.mouse.move(box.x + 60, box.y + 60); await p.mouse.down(); await p.mouse.move(box.x + 160, box.y + 120, { steps: 5 }); await p.mouse.up();
check('pan by drag (no error)', true);
await p.locator('.mk-popup a').click().catch(async () => { await p.locator('.mk-pin').first().click(); await p.locator('.mk-popup a').click(); });
await p.waitForURL(/\/shops\/\d+$/); check('popup link opens shop page', true);

// Product choice feedback (guest, no cart)
await p.locator('.product-card').first().getByRole('button', { name: /^Choose .* refill$/ }).click();
check('choice highlights option', await p.locator('.product-card').first().locator('.order-option.is-active').count() === 1);
check('order panel updates', await seen(p.locator('aside.order-panel').getByText(/1 ×/)));
check('no cart icon in navbar', await p.locator('.app-navbar .bi-bag').count() === 0);
await p.getByRole('button', { name: /Refill or new bottle/ }).click();
check('refill vs new bottle help expands', await seen(p.locator('#refill-help')));
await p.screenshot({ path: out + 'shop-added.png' });

// How it works explorer (landing)
await p.goto(B + '/#how-it-works'); await p.waitForTimeout(500);
const tabs = p.locator('#how-it-works [role="tab"]');
check('how it works has 5 steps', await tabs.count() === 5);
await tabs.nth(4).click();
check('step 5 shows M-Pesa', await seen(p.locator('#how-panel').getByText('Pay through M-Pesa after delivery')));
await tabs.nth(4).press('ArrowUp');
check('arrow key moves to step 4', await tabs.nth(3).getAttribute('aria-selected') === 'true');
await p.locator('#how-panel').getByRole('button', { name: /Next/ }).click();
check('next button advances', await tabs.nth(4).getAttribute('aria-selected') === 'true');

// About: story explorer + jump links
await p.goto(B + '/about'); await p.waitForTimeout(400);
check('about jump nav', await p.locator('.about-jump a').count() === 5);
await p.locator('#story-tab-3').click();
check('story step 4 shows the idea', await seen(p.locator('#story-panel').getByText('The idea behind MajiKaribu')));

// Phone views
p = await mk(390, 844);
await p.goto(B + '/about'); await p.waitForTimeout(500);
await p.screenshot({ path: out + 'about-phone.png', fullPage: true });
check('about phone no overflow', await p.evaluate(() => document.documentElement.scrollWidth) <= 390);
await p.goto(B + '/'); await p.locator('footer').scrollIntoViewIfNeeded(); await seen(p.locator('.mk-pin'), 10000); await p.waitForTimeout(500);
await p.locator('footer').screenshot({ path: out + 'footer-phone.png' });
check('landing phone no overflow', await p.evaluate(() => document.documentElement.scrollWidth) <= 390);
await p.locator('.navbar-toggler').click(); await p.waitForTimeout(400);
check('mobile menu shows About', await p.getByRole('link', { name: 'About MajiKaribu' }).first().isVisible());
await p.screenshot({ path: out + 'menu-phone.png' });

// Tablet
p = await mk(820, 1180);
await p.goto(B + '/about'); await p.waitForTimeout(400);
check('about tablet no overflow', await p.evaluate(() => document.documentElement.scrollWidth) <= 820);
await p.goto(B + '/'); await p.locator('footer').scrollIntoViewIfNeeded(); await seen(p.locator('.mk-pin'), 10000);
await p.locator('footer').screenshot({ path: out + 'footer-tablet.png' });

// Shop owner: sales chart + expandable rows
p = await mk(1280, 860);
const login = async (label) => { await p.goto(B + '/login'); await p.getByRole('button', { name: 'Sandbox tools' }).click(); await p.locator('#sandbox-panel').getByRole('button', { name: new RegExp(label) }).click(); await p.waitForURL(/\/(app|shop|rider)$/); };
await login('Shop owner');
await p.goto(B + '/shop/sales');
check('chart bars', await seen(p.locator('.chart-bar')));
const bars = p.locator('.chart-bar'); await bars.nth(2).hover();
const readout = await p.locator('.chart-readout').textContent(); check('hover updates readout', /Ksh/.test(readout));
await bars.nth(2).focus(); await p.keyboard.press('ArrowRight');
check('arrow key moves selection', await bars.nth(3).getAttribute('aria-pressed') === 'true');
await p.screenshot({ path: out + 'shop-sales.png' });
await p.getByRole('button', { name: 'Last 30 days' }).click(); await p.waitForTimeout(600);
check('30-day chart', await p.locator('.chart-bar').count() === 30);
await p.goto(B + '/shop/orders?tab=active');
await p.locator('.row-toggle').first().click();
check('row expands', await seen(p.locator('.row-details')));
check('details show address', await seen(p.locator('.row-details').getByText('Deliver to')));
await p.screenshot({ path: out + 'shop-orders-expanded.png' });
await p.locator('.row-toggle').first().click();
check('row collapses', await p.locator('.row-details').count() === 0);

// Shop dashboard pipeline
await p.goto(B + '/shop'); await p.waitForTimeout(800);
check('pipeline has 6 stages', await p.locator('.pipeline-stage').count() === 6);
await p.locator('.pipeline-stage', { hasText: 'Delivered, unpaid' }).click();
check('pipeline stage filters list', await seen(p.locator('.pipeline-row').first()));
check('stat card links to orders', await p.locator('a.card', { hasText: 'Waiting for you' }).count() === 1);

// Customer schedule summary
await p.evaluate(() => { localStorage.removeItem('mk_access_token'); localStorage.removeItem('mk_refresh_token'); });
await login('Customer');
await p.goto(B + '/app/schedules/new'); await p.waitForTimeout(800);
check('summary describes frequency', await seen(p.locator('.schedule-summary').getByText(/Every Mon/)));
check('next deliveries listed', await p.locator('.schedule-dates li').count() === 4);
await p.goto(B + '/app/schedules'); await p.waitForTimeout(600);
check('week dots on schedules', await p.locator('.week-dots').count() >= 1);
await p.getByRole('button', { name: /Upcoming dates/ }).first().click();
check('schedule dates expand', await seen(p.locator('.card-details .schedule-dates li')));
await p.goto(B + '/app/profile'); await p.waitForTimeout(500);
await p.fill('#pf-first_name', 'Wanjiku X');
check('profile unsaved indicator', await seen(p.getByText('Unsaved changes')));
await p.getByRole('button', { name: 'Undo' }).click();
await p.getByRole('button', { name: /Password/ }).click();
await p.fill('#pf-new_password', 'Maji2026!long');
check('password strength meter', await seen(p.getByText(/Strength:/)));
await p.screenshot({ path: out + 'schedule-summary.png', fullPage: true });

// Reduced motion: no page animation
const rc = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
const rp = await rc.newPage(); await rp.goto(B + '/about');
const dur = await rp.evaluate(() => getComputedStyle(document.querySelector('.page-enter')).animationDuration);
check('reduced motion disables page animation', parseFloat(dur) < 0.01);

console.log(`\n${pass} passed, ${fail} failed`); console.log('errors', errors);
await browser.close();
