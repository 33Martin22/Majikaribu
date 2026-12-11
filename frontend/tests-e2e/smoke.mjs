import { chromium } from 'playwright-core';
const BASE = process.env.BASE || 'http://localhost:4173';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const results = [];
const check = (name, ok, extra = '') => results.push(`${ok ? 'PASS' : 'FAIL'}  ${name} ${extra}`);
const errors = [];

async function newPage(width = 1280, height = 800) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('fonts.g')) errors.push(m.text()); });
  return page;
}

let page = await newPage();
await page.goto(BASE + '/');
check('landing renders', await page.getByRole('heading', { name: /Clean water at your door/ }).isVisible());
await page.screenshot({ path: '/home/user/qa/landing-desktop.png', fullPage: true });

// protected route while logged out -> login
await page.goto(BASE + '/app/orders');
await page.waitForURL('**/login').catch(()=>{});
check('logged-out /app/orders redirects to /login', page.url().endsWith('/login'));

// login validation
await page.getByRole('button', { name: 'Log in', exact: true }).click();
check('login shows validation errors', await page.getByText('Email is required.').isVisible());

// wrong password
await page.fill('#email', 'wanjiku@example.com');
await page.fill('#password', 'wrongpass1');
await page.getByRole('button', { name: 'Log in', exact: true }).click();
await page.waitForSelector('.alert-danger');
check('wrong password shows error', await page.getByText(/No active account/).isVisible());

// redirect back to intended page after login
await page.fill('#password', 'maji1234');
await page.getByRole('button', { name: 'Log in', exact: true }).click();
await page.waitForURL('**/app/orders');
check('login returns to /app/orders', page.url().endsWith('/app/orders'));

// customer cannot open shop area
await page.goto(BASE + '/shop');
await page.waitForURL('**/unauthorized').catch(()=>{});
await page.screenshot({ path: '/home/user/qa/unauthorized.png' });
check('customer blocked from /shop', page.url().endsWith('/unauthorized'));
// refresh keeps session
await page.goto(BASE + '/app');
check('session survives reload', page.url().endsWith('/app'));
// login page redirects logged-in user
await page.goto(BASE + '/login');
await page.waitForURL('**/app').catch(()=>{});
check('logged-in user sent away from /login', page.url().endsWith('/app'));
// logout via menu
await page.getByRole('button', { name: 'Account menu' }).click();
await page.getByRole('button', { name: 'Log out' }).click();
await page.waitForURL('**/login');
check('logout works', page.url().endsWith('/login'));

// sandbox quick sign-in; login page itself shows no test accounts
await page.goto(BASE + '/login');
check('login page has no sample accounts', !(await page.textContent('main')).match(/demo|maji1234|Wanjiku/i));
for (const [label, home] of [['Shop owner', '/shop'], ['Rider', '/rider'], ['Customer', '/app']]) {
  await page.goto(BASE + '/login');
  await page.getByRole('button', { name: 'Sandbox tools' }).click();
  await page.locator('#sandbox-panel').getByRole('button', { name: new RegExp(label) }).click();
  await page.waitForURL('**' + home);
  check(`sandbox ${label} lands on ${home}`, new URL(page.url()).pathname === home);
  await page.screenshot({ path: `/home/user/qa/home-${home.slice(1)}-desktop.png` });
  await page.evaluate(() => { localStorage.removeItem('mk_access_token'); localStorage.removeItem('mk_refresh_token'); });
}

// rider blocked from customer area, every rider route resolves
await page.goto(BASE + '/login');
await page.getByRole('button', { name: 'Sandbox tools' }).click(); await page.locator('#sandbox-panel').getByRole('button', { name: /Rider/ }).click();
await page.waitForURL('**/rider');
for (const r of ['/rider/history', '/rider/profile', '/rider/deliveries/1', '/rider/deliveries/1/payment']) {
  await page.goto(BASE + r);
  check(`route ${r}`, new URL(page.url()).pathname === r && !(await page.getByText('This page has run dry').isVisible()));
}
await page.goto(BASE + '/app');
await page.waitForURL('**/unauthorized').catch(()=>{});
check('rider blocked from /app', page.url().endsWith('/unauthorized'));

// register validation and success
await page.evaluate(() => localStorage.clear());
await page.goto(BASE + '/register?role=shop_owner');
check('register preselects shop owner', await page.locator('#role-shop_owner').isChecked());
await page.getByRole('button', { name: 'Create account' }).click();
check('register validation', await page.getByText('First name is required.').isVisible() && await page.getByText('Phone number is required.').isVisible());
await page.fill('#first_name', 'Amina'); await page.fill('#last_name', 'Hassan');
await page.fill('#email', 'amina@example.com'); await page.fill('#phone', '12345');
await page.fill('#password', 'abc'); await page.fill('#confirm_password', 'abd');
await page.getByRole('button', { name: 'Create account' }).click();
check('bad phone rejected', await page.getByText(/valid Safaricom-style/).isVisible());
check('weak password rejected', await page.getByText('Use at least 8 characters.').isVisible());
await page.fill('#phone', '0700 123 456'); await page.fill('#password', 'water2026'); await page.fill('#confirm_password', 'water2026');
await page.check('#accept_terms');
await page.getByRole('button', { name: 'Create account' }).click();
await page.waitForURL('**/shop');
check('shop owner registration lands on /shop', page.url().endsWith('/shop'));
const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('mk_mock_db_v3')).users.at(-1));
check('phone normalised to 2547…', stored.phone === '254700123456', stored.phone);
await page.goto(BASE + '/nope');
check('404 page', await page.getByText('This page has run dry').isVisible());

// mobile screenshots
const m = await newPage(375, 780);
await m.goto(BASE + '/');
await m.screenshot({ path: '/home/user/qa/landing-mobile.png', fullPage: true });
await m.goto(BASE + '/login');
await m.getByRole('button', { name: 'Sandbox tools' }).click(); await m.locator('#sandbox-panel').getByRole('button', { name: /Customer/ }).click();
await m.waitForURL('**/app');
check('mobile bottom nav visible', await m.locator('.bottom-nav').waitFor({ timeout: 5000 }).then(() => true).catch(() => false));
await m.screenshot({ path: '/home/user/qa/customer-mobile.png' });
await m.evaluate(() => { localStorage.removeItem('mk_access_token'); });
await m.goto(BASE + '/login');
await m.getByRole('button', { name: 'Sandbox tools' }).click(); await m.locator('#sandbox-panel').getByRole('button', { name: /Shop owner/ }).click();
await m.waitForURL('**/shop');
await m.getByRole('button', { name: 'Open menu' }).click();
await m.waitForSelector('#shopMenu.show');
await m.screenshot({ path: '/home/user/qa/shop-mobile-menu.png' });
await m.locator('#shopMenu').getByRole('link', { name: 'Products' }).click();
await m.waitForURL('**/shop/products');
check('shop offcanvas navigation', m.url().endsWith('/shop/products'));
await m.evaluate(() => { localStorage.removeItem('mk_access_token'); });
await m.goto(BASE + '/login');
await m.getByRole('button', { name: 'Sandbox tools' }).click(); await m.locator('#sandbox-panel').getByRole('button', { name: /Rider/ }).click();
await m.waitForURL('**/rider');
await m.screenshot({ path: '/home/user/qa/rider-mobile.png' });

console.log(results.join('\n'));
console.log('JS errors:', errors.length ? errors : 'none');
await browser.close();
