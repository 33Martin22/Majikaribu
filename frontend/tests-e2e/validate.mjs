// Visits every route for every role at 3 widths. Flags: JS errors, horizontal
// overflow, unlabeled inputs, nameless buttons/links, images without alt,
// and pages that never finish loading.
import { chromium } from 'playwright-core';
const BASE = process.env.BASE || 'http://localhost:4173';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const WIDTHS = [375, 768, 1280];
const ROUTES = {
  guest: ['/', '/about', '/login', '/register', '/register?role=shop_owner', '/shops', '/shops/1', '/shops/1/products/4', '/does-not-exist'],
  'wanjiku@example.com': ['/app', '/app/orders', '/app/orders/17', '/app/orders/17/confirmation', '/app/schedules', '/app/schedules/new', '/app/schedules/1/edit', '/app/addresses', '/app/payments', '/app/notifications', '/app/profile', '/shops', '/unauthorized'],
  'otieno@example.com': ['/shop', '/shop/orders', '/shop/orders?tab=active', '/shop/orders/16', '/shop/deliveries', '/shop/products', '/shop/riders', '/shop/sales', '/shop/profile', '/shop/account', '/shop/notifications'],
  'brian@example.com': ['/rider', '/rider/deliveries/17', '/rider/deliveries/14/payment', '/rider/history', '/rider/profile', '/rider/notifications'],
};
const issues = [];
let visited = 0;
for (const width of WIDTHS) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } });
  await ctx.route('**/tile.openstreetmap.org/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64') }));
  const page = await ctx.newPage();
  let current = '';
  page.on('pageerror', (e) => issues.push(`[${width}] ${current} JS: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('fonts.g')) issues.push(`[${width}] ${current} console: ${m.text().slice(0, 200)}`); });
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
      current = `${who.split('@')[0]} ${route}`;
      await page.goto(BASE + route);
      await page.waitForTimeout(900);
      const stillLoading = await page.locator('[role="status"]:has-text("Loading")').count();
      if (stillLoading) issues.push(`[${width}] ${current} still loading after 0.9 s`);
      const r = await page.evaluate(() => {
        const out = [];
        if (document.documentElement.scrollWidth > window.innerWidth + 1) {
          const wide = [...document.querySelectorAll('body *')].filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1 && !el.closest('.table-responsive, .offcanvas, .modal, .toast-container, .dropdown-menu'))
            .slice(0, 3).map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].slice(0, 3).join('.')}`);
          out.push(`horizontal overflow ${document.documentElement.scrollWidth}px: ${wide.join(', ')}`);
        }
        document.querySelectorAll('input:not([type=hidden]), select, textarea').forEach((el) => {
          const labelled = (el.id && document.querySelector(`label[for="${el.id}"]`)) || el.getAttribute('aria-label') || el.closest('label');
          if (!labelled) out.push(`unlabeled ${el.tagName.toLowerCase()} ${el.name || el.id || el.placeholder}`);
        });
        document.querySelectorAll('button, a[href]').forEach((el) => {
          const name = (el.innerText || '').trim() || el.getAttribute('aria-label') || el.getAttribute('title');
          if (!name && el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden') out.push(`nameless ${el.tagName.toLowerCase()} ${el.className.slice(0, 40)}`);
        });
        document.querySelectorAll('img:not([alt])').forEach(() => out.push('img without alt'));
        if (!document.querySelector('h1')) out.push('no h1');
        return [...new Set(out)];
      });
      r.forEach((x) => issues.push(`[${width}] ${current} ${x}`));
      if (width === 375 || width === 1280) await page.screenshot({ path: `/home/user/qa/v/${width}-${current.replace(/[^a-z0-9]+/gi, '_')}.png`, fullPage: true });
      visited += 1;
    }
  }
  await ctx.close();
}
console.log(`Visited ${visited} page views`);
console.log(issues.length ? issues.join('\n') : 'No issues');
await browser.close();
