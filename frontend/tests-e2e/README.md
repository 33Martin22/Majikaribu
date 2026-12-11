# Browser tests (Playwright)

These scripts click through the app in a real Chrome browser.

```bash
npm i -D playwright            # once (downloads a browser)
npm run build && npx vite preview --port 4173 &
node tests-e2e/smoke.mjs       # routes, login, roles, register (27 checks)
node tests-e2e/customer.mjs    # full customer journey (37 checks)
node tests-e2e/shop.mjs        # shop owner journey (32 checks)
node tests-e2e/validate.mjs    # every route × 3 screen widths: overflow, labels, errors
node tests-e2e/axe.mjs         # WCAG A/AA scan (needs: npm i -D axe-core)
node tests-e2e/rider.mjs       # customer → shop → rider → M-Pesa → paid, on a phone screen (22 checks)
node tests-e2e/enhancements.mjs # About page, footer map, chart, expandable rows, schedule summary (41 checks)
```

Set `BASE=http://localhost:5173` to test the dev server instead. The scripts expect Chrome at `/usr/bin/google-chrome`; with the full `playwright` package you can remove `executablePath` from `chromium.launch()`.

- `axe-flow.mjs`: accessibility scan of the ordering flow (shop choices, phone order bar, delivery details, review) at 1280 and 390 px.
