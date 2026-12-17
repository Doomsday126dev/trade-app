# Testing Apri locally

## Browser checks

Use a clean dependency install and an isolated test origin. No production test account or Firebase console changes are needed.

```sh
npm ci --ignore-scripts
npx playwright install chromium webkit
npx playwright test tests/visual-smoke.spec.js tests/apri-login.spec.js tests/apri-review.spec.js --project=desktop --project=mobile
```

The default configuration starts a server on port 4174. Both default projects use Chromium. The mobile project emulates a phone viewport and touch input. To exercise a packaged candidate on a separate loopback server, set `PLAYWRIGHT_BASE_URL` to its local URL including any path prefix.

The signed-in journeys in `visual-smoke` now submit the real sign-in form against the local test transport. It supplies an isolated directory, PIN response and database. These cases cover trainer lookup, keyboard and touch input, the My List picker, current search actions, Events, tabs, settings and preservation of archived inventory. The old Strings and Inventory tabs are retired. Private inventory must stay out of public wants and exports.

The browser fixtures never need a real PIN. Old commands in the maintenance log and archived pilot guide predate this setup. Do not use them to sign in. Verify server authorization separately with the relevant demo emulators. A simulated account does not prove deployed credentials, device sharing or production permissions.

## Before review

Run `npm run check:pages-release` and the checks selected by `scripts/select-product-checks.cjs`. Inspect failures and platform-specific skips. Keep raw imports, authentication state, traces, local test reports, browser caches and credentials out of commits.
