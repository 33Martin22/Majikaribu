// Full journey: customer orders → shop accepts/assigns → rider delivers →
// M-Pesa (fails, then succeeds on resend) → order Paid everywhere.
import { chromium } from 'playwright-core';
const BASE = process.env.BASE || 'http://localhost:4173';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const results = []; const errors = [];
const check = (name, ok, extra = '') => results.push(`${ok ? 'PASS' : 'FAIL'}  ${name} ${extra}`);
process.on('exit', () => { console.log(results.join('\n')); console.log('JS errors:', errors.length ? errors : 'none'); });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
page.on('pageerror', (e) => errors.push(page.url() + ' :: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('fonts.g')) errors.push(page.url() + ' :: ' + m.text().slice(0, 300)); });
const seen = (loc, t = 10000) => loc.first().waitFor({ timeout: t }).then(() => true).catch(() => false);
const shot = (n) => page.screenshot({ path: `/home/user/qa/r-${n}.png`, fullPage: true });
const loginAs = async (email) => {
  await page.evaluate(() => { localStorage.removeItem('mk_access_token'); localStorage.removeItem('mk_refresh_token'); });
  await page.goto(BASE + '/login');
  await page.fill('#email', email); await page.fill('#password', 'maji1234');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await page.waitForURL(/\/(app|shop|rider)$/);
};
await page.goto(BASE + '/'); await page.evaluate(() => localStorage.clear());

// --- Rider: existing seeded deliveries
await loginAs('brian@example.com');
check('rider today list', await seen(page.getByRole('heading', { name: 'Deliveries', exact: true })));
const cards = await page.locator('a.card').count();
check('assigned deliveries shown', cards >= 2, String(cards));
check('awaiting payment banner (Achieng unpaid)', await seen(page.getByText(/Waiting for payment: 1 delivery/)));
await shot('today');
await page.getByRole('button', { name: /Awaiting pay/ }).click();
check('awaiting pay tile filters list', await seen(page.locator('a.card', { hasText: 'Achieng' })));
check('next-step hint on card', await seen(page.getByText('Waiting for M-Pesa')));
await page.getByRole('button', { name: /To deliver/ }).click();

// Rider can't open another rider's order (Kevin's paid order id?) → find one not his via unauthorized id
await page.goto(BASE + '/rider/deliveries/9999');
check('unknown/other order blocked', await seen(page.getByText('Order not found.')));

// --- Customer places order (pay on delivery)
await loginAs('wanjiku@example.com');
await page.goto(BASE + '/shops/1');
await page.locator('.product-card', { hasText: '20 L drinking water' }).getByRole('button', { name: 'Choose 20 L refill' }).click();
await page.goto(BASE + '/app/checkout');
await page.getByRole('button', { name: /Review order/ }).click();
await page.getByRole('button', { name: 'Confirm order' }).click();
await page.waitForURL(/confirmation/);
const orderUrl = page.url().replace('/confirmation', '');
const orderId = orderUrl.split('/').pop();

// --- Shop accepts, prepares, assigns Brian, ready
await loginAs('otieno@example.com');
await page.goto(BASE + `/shop/orders/${orderId}`);
await page.getByRole('button', { name: /Accept/ }).click();
await seen(page.getByRole('button', { name: /Start preparing/ }));
await page.getByRole('button', { name: /Start preparing/ }).click();
await seen(page.locator(`#rider-${orderId}`));
const opts = await page.locator(`#rider-${orderId} option`).allInnerTexts();
await page.locator(`#rider-${orderId}`).selectOption({ label: opts.find((o) => o.startsWith('Brian')) });
await page.getByRole('button', { name: 'Assign' }).click();
await seen(page.getByText('Rider assigned'));
await page.getByRole('button', { name: /Ready for pickup/ }).click();
check('shop marked ready', await seen(page.locator('h1 .badge', { hasText: 'Ready for pickup' })));

// --- Rider delivers
await page.evaluate(() => localStorage.setItem('mk_mock_settings', JSON.stringify({ stkOutcome: 'failed' })));
await loginAs('brian@example.com');
check('new delivery flagged', await seen(page.getByText('New: tap to open')));
await page.goto(BASE + `/rider/deliveries/${orderId}`);
await page.getByRole('button', { name: /Got it/ }).click();
check('acknowledged', await seen(page.getByRole('button', { name: /Picked up/ })));
await shot('delivery-ready');
await page.getByRole('button', { name: /Can’t deliver/ }).click();
await page.getByRole('radio', { name: 'Other' }).check();
await page.getByRole('button', { name: 'Report failed delivery' }).click();
check('fail needs details for Other', await seen(page.getByText('Please describe what happened.')));
await page.locator('.modal').getByRole('button', { name: 'Back' }).click();
await page.getByRole('button', { name: /Picked up/ }).click();
check('out for delivery', await seen(page.getByRole('button', { name: /Confirm delivery/ })));
await page.getByRole('button', { name: /Confirm delivery/ }).click();
check('empties default 1', (await page.locator('.modal input[aria-label="Empty bottles collected"]').inputValue()) === '1');
await shot('confirm-modal');
await page.getByRole('button', { name: /Confirm & send M-Pesa prompt/ }).click();
await page.waitForURL(/payment$/);
check('waiting for PIN screen', await seen(page.getByText('Waiting for PIN…')));
await shot('waiting');
check('failed payment shown', await seen(page.getByText('Payment not completed'), 15000));
check('till fallback shown', await seen(page.getByText('Or the customer pays to the till')));
await shot('failed');
check('rider has no mark-paid control', !(await page.getByRole('button', { name: /mark.*paid/i }).count()));
await page.evaluate(() => localStorage.setItem('mk_mock_settings', JSON.stringify({ stkOutcome: 'success' })));
await page.getByRole('button', { name: /Resend prompt/ }).click();
check('paid after resend', await seen(page.getByText(/^Paid Ksh/), 15000));
await shot('paid');

// --- Customer sees Paid
await loginAs('wanjiku@example.com');
await page.goto(orderUrl);
check('customer sees Paid', await seen(page.locator('h1 .badge', { hasText: 'Paid' })));
check('customer timeline complete', await seen(page.getByText(/Delivered\. Empties collected: 1/)));

// --- Rider history + profile
await loginAs('brian@example.com');
await page.goto(BASE + '/rider/history');
await seen(page.locator('a.card'));
check('history lists deliveries', (await page.locator('a.card').count()) >= 1);
await page.getByRole('button', { name: 'Today' }).click();
check('today filter', await seen(page.getByText(/Delivered/)));
await page.goto(BASE + '/rider/profile');
check('rider profile shows shop', await seen(page.getByText('I deliver for')) && await seen(page.getByText('Kahawa Pure Water')));
await page.goto(BASE + '/rider/notifications');
check('rider notifications', await seen(page.getByRole('heading', { name: 'Notifications' })));
// rider cannot reach shop/customer areas
await page.goto(BASE + '/shop/orders');
check('rider blocked from shop', await seen(page.getByText('You don’t have access to this page')));
await browser.close();
