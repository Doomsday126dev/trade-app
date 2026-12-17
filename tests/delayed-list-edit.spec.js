const {test, expect} = require('@playwright/test');
const editor = require('./helpers/want-editor-application.cjs');

test.use({serviceWorkers:'block', colorScheme:'dark'});

const card = '#combined-list .wants-row[data-name="Pikachu"]';
const dialog = '#combined-editor-modal';

// Hold the actual sync reads after the legacy list paints, as happens on a slow first load.
async function delayedEdit(page) {
  await editor.install(page);
  await page.evaluate(async () => {
    await stopAccountSyncRuntime();
    __editorFixture.holdReads = true;
    watchListStart();
  });
  await page.waitForFunction(() => __editorFixture.readWaiters.length > 0 && !accountSyncProjectionReady());
  await page.locator(card + ' .wants-name').first().click();
  await expect(page.locator('#combined-list [aria-busy="true"]').first()).toBeVisible();
  await expect(page.locator('#toast')).toHaveText('Checking the saved list…');
  await expect(page.locator(dialog)).toBeHidden();
}

async function release(page) {
  await page.evaluate(async () => {
    const ready = initialListLoad.ready;
    __editorFixture.holdReads = false;
    __editorFixture.readWaiters.splice(0).forEach(resolve => resolve());
    await ready;
  });
  await page.waitForFunction(() => !initialListLoad && accountSyncProjectionReady());
  await expect(page.locator('#combined-list [aria-busy="true"]')).toHaveCount(0);
}

test('the waiting message clears as the requested editor opens', async ({page}) => {
  await delayedEdit(page);
  await release(page);
  await expect(page.locator(dialog)).toBeVisible();
  await expect(page.locator('#combined-editor-title')).toHaveText('Edit Pokémon');
  // Inspect the first open state without auto-waiting for the toast timeout.
  expect(await page.locator('#toast').isVisible()).toBe(false);
  await page.locator('#combined-close').click();
  await expect(page.locator(dialog)).toBeHidden();
});

test('opening the account menu cancels a waiting edit and keeps the menu usable', async ({page}) => {
  await delayedEdit(page);
  await page.locator('#account-trigger').click();
  await expect(page.locator('#account-popover')).toBeVisible();
  const covered = await page.locator('#toast').isVisible();
  await release(page);
  await expect(page.locator('#account-popover')).toBeVisible();
  expect(await page.locator(dialog).isVisible()).toBe(false);
  expect(covered).toBe(false);
  await page.keyboard.press('Escape');
  await expect(page.locator('#account-trigger')).toBeFocused();
  await page.locator(card + ' .wants-name').first().click();
  await expect(page.locator(dialog)).toBeVisible();
});

test('leaving My List and returning cannot revive an earlier edit request', async ({page}) => {
  await delayedEdit(page);
  await page.locator('[data-tab="find"]').click();
  await page.locator('[data-tab="mylist"]').click();
  await release(page);
  expect(await page.locator(dialog).isVisible()).toBe(false);
  expect(await page.locator('#toast').isVisible()).toBe(false);
  await expect(page.locator(card)).toBeVisible();
});

test('a later message survives completion of a waiting edit', async ({page}) => {
  await delayedEdit(page);
  await page.evaluate(() => toast('Another operation needs review', 15000));
  await release(page);
  await expect(page.locator(dialog)).toBeVisible();
  await expect(page.locator('#toast')).toHaveText('Another operation needs review');
});
