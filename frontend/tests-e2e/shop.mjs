import { chromium } from 'playwright-core';
const BASE = process.env.BASE || 'http://localhost:4173';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const results = []; const errors = [];
const check = (name, ok, extra = '') => results.push(`${ok ? 'PASS' : 'FAIL'}  ${name} ${extra}`);
process.on('exit', () => { console.log(results.join('\n')); console.log('JS errors:', errors.length ? errors : 'none'); });
const page = await (await browser.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
page.on('pageerror', (e) => errors.push(page.url() + ' :: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('fonts.g')) errors.push(page.url() + ' :: ' + m.text().slice(0, 300)); });
const seen = (loc, t = 8000) => loc.first().waitFor({ timeout: t }).then(() => true).catch(() => false);
const shot = (n) => page.screenshot({ path: `/home/user/qa/s-${n}.png`, fullPage: true });
const loginAs = async (email) => {
  await page.evaluate(() => { localStorage.removeItem('mk_access_token'); localStorage.removeItem('mk_refresh_token'); });
  await page.goto(BASE + '/login');
  await page.fill('#email', email); await page.fill('#password', 'maji1234');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await page.waitForURL(/\/(app|shop|rider)$/);
};

await page.goto(BASE + '/'); await page.evaluate(() => localStorage.clear());

// Customer Achieng submits a till code first (so the shop has one to check)
await loginAs('achieng@example.com');
await page.getByRole('link', { name: 'Pay now' }).click();
await page.fill('#mpesa-code', 'QAB12CD34E');
await page.getByRole('button', { name: 'Submit' }).click();
await seen(page.getByText('Waiting for Kahawa Pure Water to confirm'));

await loginAs('otieno@example.com');
check('dashboard loads', await seen(page.getByRole('heading', { name: 'New orders' })));
check('header shows shop name', await seen(page.locator('header').getByText('Kahawa Pure Water')));
check('till check card', await seen(page.getByText('Till payments to check (1)')));
const incoming = await page.locator('.list-group-item').count();
check('2 incoming orders', incoming === 2, String(incoming));
await shot('dashboard');

// Confirm the till payment
await page.getByRole('link', { name: 'Check' }).click();
await seen(page.getByText('Check this till payment'));
await shot('till-check');
await page.getByRole('button', { name: 'I received it' }).click();
check('till payment confirmed → Paid', await seen(page.getByText('Payment confirmed. Order marked paid.')));
check('order status Paid', await seen(page.locator('h1 .badge', { hasText: 'Paid' })));

// Accept → prepare → assign → ready on an incoming order
await page.goto(BASE + '/shop/orders');
await page.waitForSelector('tbody tr');
const firstRef = await page.locator('tbody tr').first().locator('a').first().innerText();
await page.locator('tbody tr').first().getByRole('link', { name: /Open/ }).click();
await page.waitForURL(/shop\/orders\/\d+/);
await page.waitForSelector('text=To prepare');
await page.getByRole('button', { name: /Accept/ }).click();
check('accept', await seen(page.getByText(`Order ${firstRef} accepted`)));
await page.getByRole('button', { name: /Start preparing/ }).click();
check('preparing', await seen(page.locator('h1 .badge', { hasText: 'Preparing' })));
check('ready disabled without rider', await page.getByRole('button', { name: /Ready for pickup/ }).isDisabled());
await page.locator('select[id^="rider-"]').selectOption({ label: /Kevin/ }).catch(async () => {
  const opts = await page.locator('select[id^="rider-"] option').allInnerTexts();
  await page.locator('select[id^="rider-"]').selectOption({ label: opts.find((o) => o.startsWith('Kevin')) });
});
await page.getByRole('button', { name: 'Assign' }).click();
check('rider assigned', await seen(page.getByText('Rider assigned')));
await page.getByRole('button', { name: /Ready for pickup/ }).click();
check('ready for pickup', await seen(page.locator('h1 .badge', { hasText: 'Ready for pickup' })));
await shot('order-ready');

// Reject the other incoming order (reason required)
await page.goto(BASE + '/shop/orders');
await page.waitForSelector('tbody tr');
await page.locator('tbody tr').first().getByRole('button', { name: 'Reject' }).click();
await page.locator('.modal').getByRole('button', { name: 'Reject order' }).click();
check('reject needs reason', await seen(page.getByText('Please give a reason.')));
await page.fill('#confirm-reason', 'Out of 18.9 L bottles until tomorrow.');
await page.locator('.modal').getByRole('button', { name: 'Reject order' }).click();
check('order rejected', await seen(page.getByText('Order rejected')));
await page.getByRole('button', { name: /Rejected & cancelled/ }).click();
await page.waitForTimeout(500);
check('rejected tab shows it', (await page.locator('tbody tr').count()) >= 2, String(await page.locator('tbody tr').count()) + ' ' + page.url());

// Deliveries
await page.goto(BASE + '/shop/deliveries');
check('deliveries grouped by rider', await seen(page.getByText('Brian Mwangi')) && await seen(page.getByText('Kevin Omondi')));
await shot('deliveries');

// Products
await page.goto(BASE + '/shop/products');
await page.waitForSelector('tbody tr');
await page.getByRole('button', { name: 'Edit 20 L' }).click();
await page.fill('#pr-water_price', '0');
await page.getByRole('button', { name: 'Save product' }).click();
check('price validation', await seen(page.getByText('Enter a price above 0.')));
await page.fill('#pr-water_price', '210');
await page.getByRole('button', { name: 'Save product' }).click();
check('price updated', await seen(page.locator('tr', { hasText: '20 L' }).getByText('Ksh 210')));
await page.getByRole('button', { name: /Add size/ }).click();
await page.selectOption('#pr-size', '20');
await page.fill('#pr-water_price', '200'); await page.fill('#pr-bottle_price', '500');
await page.getByRole('button', { name: 'Save product' }).click();
check('duplicate size blocked', await seen(page.getByText(/already sell 20 L/)));
await page.getByRole('button', { name: 'Cancel' }).click();
await shot('before-toggle');
await page.locator('#avail-1').click();
const tg = await seen(page.getByText('5 L is now unavailable')); await shot('after-toggle'); check('availability toggle', !(await page.locator('#avail-1').isChecked()), String(tg));
await shot('products');

// Riders
await page.goto(BASE + '/shop/riders');
await page.getByRole('button', { name: /Add rider/ }).first().click();
await page.locator('.modal').getByRole('button', { name: 'Add rider' }).click();
check('rider validation', await seen(page.getByText('First name is required.')));
await page.fill('#rd-first_name', 'Moses'); await page.fill('#rd-last_name', 'Kibet');
await page.fill('#rd-phone', '0745 111 222'); await page.fill('#rd-email', 'moses@example.com');
await page.locator('.modal').getByRole('button', { name: 'Add rider' }).click();
check('rider added', await seen(page.getByText('Moses Kibet added')));
await page.locator('.card', { hasText: 'Moses Kibet' }).getByRole('button', { name: 'Deactivate' }).click();
check('rider deactivated', await seen(page.getByText('Moses deactivated')));

// Sales
await page.goto(BASE + '/shop/sales');
check('sales loads', await seen(page.getByText('Revenue by day')));
await page.getByRole('button', { name: 'Last 30 days' }).click();
await page.waitForTimeout(600);
check('by-size table filled', (await page.locator('tbody tr').count()) >= 2);
await shot('sales');

// Shop profile edit
await page.goto(BASE + '/shop/profile');
await page.fill('#sp-till_number', '12');
await page.getByRole('button', { name: 'Save changes' }).click();
check('till validation', await seen(page.getByText(/5–7 digit/)));
await page.fill('#sp-till_number', '5101371');
await page.fill('#sp-delivery_fee_per_km', '25');
check('fee example updates', await seen(page.getByText(/2\.5 km → Ksh 80/)));
await page.getByRole('button', { name: 'Save changes' }).click();
check('profile saved', await seen(page.getByText('Shop details saved')));
await shot('profile');

// New shop owner onboarding
await page.evaluate(() => { localStorage.removeItem('mk_access_token'); });
await page.goto(BASE + '/register?role=shop_owner');
await page.fill('#first_name', 'Rose'); await page.fill('#last_name', 'Atieno');
await page.fill('#email', 'rose@example.com'); await page.fill('#phone', '0756 333 444');
await page.fill('#password', 'water2026'); await page.fill('#confirm_password', 'water2026');
await page.check('#accept_terms');
await page.getByRole('button', { name: 'Create account' }).click();
await page.waitForURL('**/shop/profile');
check('new owner sent to setup', await seen(page.getByRole('heading', { name: 'Set up your shop' })));
await page.fill('#sp-name', 'Garden Fresh Refill');
await page.selectOption('#sp-estate', 'Garden Estate');
await page.fill('#sp-address', 'Shop 2, Garden Estate Rd');
await page.fill('#sp-phone', '0756 333 444');
await page.fill('#sp-till_number', '884422');
await page.getByRole('button', { name: 'Create shop' }).click();
check('shop created pending', await seen(page.getByText('waiting for verification')));
await page.setInputFiles('#doc-Public-health-certificate', { name: 'health.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
check('document uploaded', await seen(page.getByText('health.pdf')));
await page.goto(BASE + '/shop');
check('dashboard reachable after setup', await seen(page.getByRole('heading', { name: 'Dashboard' })));
await page.goto(BASE + '/shops');
await page.waitForSelector('.card-hover');
check('pending shop hidden from customers', !(await page.getByText('Garden Fresh Refill').count()));

const m = await browser.newPage({ viewport: { width: 390, height: 844 } });
await m.goto(BASE + '/');
await m.evaluate(() => { localStorage.setItem('mk_access_token', 'mock-access.2'); });
await m.goto(BASE + '/shop/orders');
await m.waitForTimeout(1500);
await m.screenshot({ path: '/home/user/qa/s-mobile-orders.png', fullPage: true });
await browser.close();
