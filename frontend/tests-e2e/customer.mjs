import { chromium } from 'playwright-core';
async function setStk(page, value) {
  await page.getByRole('button', { name: 'Sandbox tools' }).click();
  await page.selectOption('#stk-outcome', value);
  await page.keyboard.press('Escape');
}
const BASE = process.env.BASE || 'http://localhost:4173';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const results = []; const errors = [];
const check = (name, ok, extra = '') => results.push(`${ok ? 'PASS' : 'FAIL'}  ${name} ${extra}`);
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(page.url() + ' :: ' + e.message + ' :: ' + (e.cause?.message || '') + (e.stack||'').slice(0,600)));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('fonts.g')) errors.push(page.url() + ' :: ' + m.text().slice(0, 400)); });
const shot = (n) => page.screenshot({ path: `/home/user/qa/c-${n}.png`, fullPage: true });
const login = async (label) => {
  await page.evaluate(() => { localStorage.removeItem('mk_access_token'); localStorage.removeItem('mk_refresh_token'); });
  await page.goto(BASE + '/login');
  await page.getByRole('button', { name: 'Sandbox tools' }).click();
  await page.locator('#sandbox-panel').getByRole('button', { name: new RegExp(label) }).click();
  await page.waitForURL(/\/(app|shop|rider)$/);
};
process.on('exit',()=>console.log(results.join('\n'), errors));
const seen = (loc, t = 8000) => loc.first().waitFor({ timeout: t }).then(() => true).catch(() => false);
const text = async () => page.locator('main').innerText();

await page.goto(BASE + '/');
await page.evaluate(() => localStorage.clear());
await login('Customer');
await page.waitForSelector('text=On the way');
check('dashboard shows active order', (await text()).includes('Out for delivery'));
check('dashboard shows next schedule', (await text()).toLowerCase().includes('next scheduled delivery') && (await text()).includes('20 L'));
await shot('dashboard');

// Shops discovery
await page.goto(BASE + '/shops');
await page.waitForSelector('.shop-tile');
const names = await page.locator('.shop-tile h3').allInnerTexts();
check('6 verified shops listed', names.length === 6, names.join(' | '));
check('unverified shops hidden', !names.some((n) => /Thome|Mwiki/.test(n)));
check('nearest first', names[0] === 'Kahawa Pure Water', names[0]);
await page.fill('#shop-search', 'zimmer');
check('search filter', (await page.locator('.shop-tile h3').allInnerTexts()).join() === 'Zimmerman Springs');
await page.fill('#shop-search', '');
await page.getByRole('button', { name: '18.9 L', exact: true }).click();
await page.waitForTimeout(600);
check('size chip filter 18.9 L', (await page.locator('.shop-tile h3').allInnerTexts()).length === 2, (await page.locator('.shop-tile h3').allInnerTexts()).join('|'));
check('matching size highlighted', await page.locator('.size-chip.is-match').count() === 2);
await page.getByRole('button', { name: 'Clear filters' }).click();
await page.waitForTimeout(500);
await shot('shops');

// Shop page: choose water (no cart)
await page.getByRole('link', { name: 'Kahawa Pure Water' }).click();
await page.waitForSelector('text=Choose your water');
check('order steps shown (step 1)', await seen(page.locator('.order-steps .is-current', { hasText: 'Choose water' })));
const card20 = page.locator('.product-card', { hasText: '20 L drinking water' });
await card20.getByRole('button', { name: 'Choose 20 L refill' }).click();
await card20.getByRole('button', { name: 'Increase 20 l refill quantity' }).click();
const card5 = page.locator('.product-card', { hasText: '5 L drinking water' });
await card5.getByRole('button', { name: 'Choose 5 L with new bottle' }).click();
check('refill row active', await card20.locator('.order-option.is-active').count() === 1);
check('card shows in your order', await seen(card20.getByText('2 in your order')));
const panel = page.locator('aside.order-panel');
check('panel lists refill', await seen(panel.getByText('2 × 20 L')));
check('panel lists new bottle', await seen(panel.getByText('new bottle + water')));
const ptext = await panel.innerText();
check('panel subtotal 600', ptext.includes('Ksh 600'), ptext.replace(/\n/g, ' '));
await shot('shop-details');
// remove and re-add from panel
await panel.getByRole('button', { name: /Remove 5 L with new bottle/ }).click();
check('remove line from panel', !(await panel.innerText()).includes('new bottle + water'));
await card5.getByRole('button', { name: 'Choose 5 L with new bottle' }).click();

// Cross-shop switch prompt
await page.goto(BASE + '/shops/2');
await page.locator('.product-card', { hasText: '5 L drinking water' }).getByRole('button', { name: 'Choose 5 L refill' }).click();
check('other-shop prompt', await seen(page.getByText('Start a new order?')));
await page.getByRole('button', { name: 'Go back' }).click();

// Delivery details (step 2) → Review (step 3) → Confirm
await page.goto(BASE + '/shops/1');
await page.getByRole('button', { name: /Continue to delivery/ }).first().click();
await page.waitForURL('**/app/checkout');
await page.waitForSelector('text=Delivery address');
check('step 2 current', await seen(page.locator('.order-steps .is-current', { hasText: 'Delivery details' })));
check('pay on delivery enabled', await page.locator('input[name="timing"]').first().isEnabled());
const s2 = await page.locator('.col-lg-4 .card').innerText();
check('water total 450', s2.includes('Ksh 450'), s2.replace(/\n/g, ' '));
check('bottle total 150', s2.includes('Ksh 150'));
check('delivery fee from address', /Delivery · 0\.\d km/.test(s2));
await shot('checkout');
await page.getByRole('button', { name: /Review order/ }).click();
await page.waitForSelector('text=Review and confirm');
check('review shows address', await seen(page.locator('.review-card').getByText('Deliver to')));
check('review shows M-Pesa on delivery', await seen(page.locator('.review-card').getByText('M-Pesa on delivery')));
await shot('review');
await page.locator('.review-card').getByRole('button', { name: 'Change' }).nth(1).click();
check('change goes back to step 2', await seen(page.getByText('Delivery address')));
await page.getByRole('button', { name: /Review order/ }).click();
await page.getByRole('button', { name: 'Confirm order' }).click();
await page.waitForURL(/confirmation/);
check('order placed confirmation', await seen(page.getByText('Order placed!')));
await shot('confirmation'); await page.getByRole('link', { name: /Track order/ }).click();
await page.waitForSelector('text=Progress');
check('tracking shows Pending', (await text()).includes('Pending'));
// cancel
await page.getByRole('button', { name: /Cancel order/ }).click();
await page.locator('.modal').getByRole('button', { name: 'Cancel order' }).click();
await page.waitForSelector('text=Reason:');
check('cancel pending order', (await text()).includes('Cancelled'));
await shot('tracking-cancelled');

// Orders list & reorder
await page.goto(BASE + '/app/orders');
await page.getByRole('button', { name: /Completed/ }).click();
await page.waitForSelector('.card-hover');
check('completed tab lists paid orders', (await page.locator('.card-hover').count()) >= 4, String(await page.locator('.card-hover').count()));
check('progress tracker on cards', await page.locator('.mini-track').count() >= 4);
await page.locator('.card-hover').first().getByRole('button', { name: /Details/ }).click();
check('order details expand', await seen(page.locator('.card-details').getByText('Items')));
await page.locator('.card-hover').first().getByRole('button', { name: /Order again/ }).click();
await page.waitForURL('**/app/checkout');
check('reorder opens delivery details', await seen(page.getByText('Delivery address')));

// Addresses CRUD
await page.goto(BASE + '/app/addresses');
await page.getByRole('button', { name: /Add address/ }).first().click();
await page.getByRole('button', { name: 'Save address' }).click();
check('address validation', await seen(page.getByText('Estate is required.')));
await page.selectOption('#addr-estate', 'Zimmerman');
await page.fill('#addr-house_no', '7');
await page.fill('#addr-building', 'Mama Lucy Court');
await page.fill('#addr-landmark', 'Near the Total petrol station');
await page.getByRole('button', { name: 'Other' }).click();
await page.getByRole('button', { name: 'Save address' }).click();
await page.waitForSelector('text=Mama Lucy Court');
check('address added', true);
await page.locator('.card', { hasText: 'Mama Lucy Court' }).getByRole('button', { name: /Delete/ }).click();
await page.locator('.modal').getByRole('button', { name: 'Delete' }).click();
await page.waitForSelector('text=Mama Lucy Court', { state: 'detached' });
check('address deleted', true);

// Schedule create weekly + pause
await page.goto(BASE + '/app/schedules/new');
await page.waitForSelector('#sch-shop');
await page.selectOption('#sch-shop', { label: 'Githurai Crystal Drops (Githurai 44)' });
await page.waitForSelector('#sch-p-14');
await page.check('#sch-p-14');
await page.getByRole('button', { name: 'Mon', exact: true }).click(); // deselect default Mon
await page.getByRole('button', { name: 'Create schedule' }).click();
check('weekday validation', await seen(page.getByText('Pick at least one day.')));
await page.getByRole('button', { name: 'Wed', exact: true }).click();
await page.getByRole('button', { name: 'Sat', exact: true }).click();
await page.getByRole('button', { name: 'Create schedule' }).click();
await page.waitForURL('**/app/schedules');
check('schedule created', await seen(page.getByText('Every Wed, Sat')));
await page.locator('.card', { hasText: 'Every Wed, Sat' }).getByRole('switch').click();
await page.waitForTimeout(600);
check('schedule paused', (await page.locator('.card', { hasText: 'Every Wed, Sat' }).innerText()).includes('Paused'));
await shot('schedules');

// Payments, notifications, profile
await page.goto(BASE + '/app/payments');
await page.waitForSelector('table');
check('payments table', (await page.locator('tbody tr').count()) >= 5);
await page.goto(BASE + '/app/notifications');
await page.waitForSelector('text=Notifications');
await page.getByRole('button', { name: /Mark all as read/ }).click();
check('mark all read', await seen(page.getByText('You’re all caught up')));
await page.goto(BASE + '/app/profile');
await page.fill('#pf-phone', '123');
await page.getByRole('button', { name: 'Save changes' }).click();
check('profile phone validation', await seen(page.getByText(/valid Safaricom/)));
await page.fill('#pf-phone', '0712 345 678');
await page.fill('#pf-first_name', 'Wanjiku W.');
await page.getByRole('button', { name: 'Save changes' }).click();
check('profile saved', await seen(page.getByText('Profile saved')));

// Unpaid-order block (Achieng has a delivered, unpaid order)
await login('Customer'); // still wanjiku; switch via direct login for Achieng
await page.evaluate(() => { localStorage.removeItem('mk_access_token'); });
await page.goto(BASE + '/login');
await page.fill('#email', 'achieng@example.com'); await page.fill('#password', 'maji1234');
await page.getByRole('button', { name: 'Log in', exact: true }).click();
await page.waitForURL('**/app');
check('dashboard unpaid alert', await seen(page.getByText(/was delivered but isn’t paid/)));
const unpaidLink = page.getByRole('link', { name: 'Pay now' });
await unpaidLink.click();
await page.waitForSelector('text=Or pay to the shop’s till');
check('till number shown after failed STK', (await text()).includes('Till number'));
await page.fill('#mpesa-code', 'BAD');
await page.getByRole('button', { name: 'Submit' }).click();
check('mpesa code validation', await seen(page.getByText(/10 letters and numbers/).first()));
await page.fill('#mpesa-code', 'QKT7Y2M4PL');
await page.getByRole('button', { name: 'Submit' }).click();
await page.waitForSelector('text=Waiting for Kahawa Pure Water to confirm');
check('manual code awaits shop', true);
await shot('manual-till');

// New customer: forced Pay now, STK fails then retry succeeds
await page.evaluate(() => { localStorage.removeItem('mk_access_token'); localStorage.removeItem('mk_order_draft'); localStorage.removeItem('mk_location_choice'); });
await page.goto(BASE + '/register');
await page.fill('#first_name', 'Juma'); await page.fill('#last_name', 'Baraka');
await page.fill('#email', 'juma@example.com'); await page.fill('#phone', '0798 765 432');
await page.fill('#password', 'water2026'); await page.fill('#confirm_password', 'water2026');
await page.check('#accept_terms');
await page.getByRole('button', { name: 'Create account' }).click();
await page.waitForURL('**/app');
await setStk(page, 'failed');
await page.goto(BASE + '/shops/1');
await page.locator('.product-card', { hasText: '20 L drinking water' }).getByRole('button', { name: 'Choose 20 L refill' }).click();
await page.goto(BASE + '/app/checkout');
await page.waitForSelector('text=no saved addresses');
check('new customer pay-on-delivery locked', await seen(page.getByText('Unlocks after your first paid order.')));
await page.getByRole('button', { name: /New address/ }).click();
await page.selectOption('#addr-estate', 'Kahawa West');
await page.fill('#addr-house_no', '22'); await page.fill('#addr-building', 'Sunrise Flats'); await page.fill('#addr-landmark', 'Near Kahawa stage');
await page.getByRole('button', { name: 'Save address' }).click();
await page.waitForSelector('text=Sunrise Flats');
await shot('checkout-new-customer');
await page.getByRole('button', { name: /Review order/ }).click();
await page.getByRole('button', { name: /Pay Ksh .* with M-Pesa/ }).click();
await page.waitForURL(/confirmation/);
check('awaiting payment screen', await seen(page.getByText('Complete payment on your phone')));
await page.waitForSelector('text=Resend M-Pesa prompt', { timeout: 15000 });
check('failed STK shows resend', true);
await setStk(page, 'success');
await page.getByRole('button', { name: /Resend M-Pesa prompt/ }).click();
await page.waitForSelector('text=Order placed!', { timeout: 15000 });
check('retry succeeds → order sent to shop', true);
await shot('paid-confirmation');

// mobile
const m = await browser.newPage({ viewport: { width: 375, height: 800 } });
await m.goto(BASE + '/app/checkout'.replace('checkout', 'orders'));
await m.waitForTimeout(800);
await m.screenshot({ path: '/home/user/qa/c-mobile-orders.png', fullPage: true });
await m.goto(BASE + '/shops/1');
await m.waitForSelector('text=Drinking water');
await m.screenshot({ path: '/home/user/qa/c-mobile-shop.png', fullPage: true });


await browser.close();
