import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:4173\/)/, (route) => route.abort());
});

for (const name of ['yatai', 'access']) {
  test(`${name}: メニューを閉じた後も地図を開閉・拡大できる`, async ({ page }) => {
    await page.goto(`/${name}.html`);
    await page.locator('.mobile-menu__btn').click();
    await page.keyboard.press('Escape');
    const trigger = name === 'yatai' ? '.yatai-map-link' : '[data-open-campus-map]';
    const selector = name === 'yatai' ? '.yatai-map-viewer' : '.access-map-viewer';
    await page.locator(trigger).first().click();
    const viewer = page.locator(selector);
    await expect(viewer).toHaveJSProperty('open', true);
    await viewer.locator('img').evaluate((image) => image.decode());
    await viewer.locator('[data-map-zoom="in"]').click();
    await expect(viewer.locator('output')).toHaveText('150%');
    await viewer.locator('[data-map-zoom="reset"]').click();
    await expect(viewer.locator('output')).toHaveText('100%');
    await page.keyboard.press('Escape');
    await expect(viewer).toHaveJSProperty('open', false);
    await expect(page.locator('#content')).toHaveJSProperty('inert', false);
  });
}

test('新歓の局紹介をすべて開閉できる', async ({ page }) => {
  await page.goto('/shinkan.html');
  const circles = page.locator('.circle[data-modal]');
  for (let i = 0; i < (await circles.count()); i++) {
    const trigger = circles.nth(i);
    const dialog = page.locator(`#${await trigger.getAttribute('data-modal')}`);
    await trigger.click();
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('h2')).toHaveText(await trigger.innerText());
    await dialog.locator('.close').click();
    await expect(dialog).toBeHidden();
  }
  // 実際のbuttonとdialogなので、キーボードだけでも開閉し元の場所へ戻れる。
  await circles.first().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#modal-1')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#modal-1')).toBeHidden();
  await expect(circles.first()).toBeFocused();
});
