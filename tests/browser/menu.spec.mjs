import { test, expect } from '@playwright/test';
import { readdir } from 'node:fs/promises';

// ページ名を固定しない。新しく作ったページも、共通メニューの検査対象になる。
const pages = (await readdir(new URL('../../src/pages/', import.meta.url)))
  .filter((name) => name.endsWith('.html'))
  .sort();

test.beforeEach(async ({ page }) => {
  // 外部サービスの応答待ちを避け、サイト自身の操作に絞って検査する。
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:4173\/)/, (route) => route.abort());
});

for (const name of pages) {
  test(`${name}: マウス・Enter・Space・Escape・Tabでメニューを操作できる`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`/${name}`);
    const button = page.locator('.mobile-menu__btn');
    const menu = page.locator('.mobile-menu');
    const links = menu.locator('a[href]');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(menu).toHaveJSProperty('inert', true);

    // タッチ機能があっても、マウスからのクリックを受け付ける必要がある。
    await button.click();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(links.first()).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(links.nth(1)).toBeFocused();
    await links.last().focus();
    await page.keyboard.press('Tab');
    await expect(button).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(links.last()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(button).toBeFocused();
    await expect(page.locator('#content')).toHaveJSProperty('inert', false);

    for (const key of ['Enter', 'Space']) {
      await button.press(key);
      await expect(button).toHaveAttribute('aria-expanded', 'true');
      await page.keyboard.press('Escape');
      await expect(button).toHaveAttribute('aria-expanded', 'false');
    }
    expect(errors).toEqual([]);
  });
}

test('タップで開き、背景を押して閉じる', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'touch', 'タッチ端末での検査');
  await page.goto('/index.html');
  const button = page.locator('.mobile-menu__btn');
  await button.tap();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await page.locator('.mobile-menu__cover').dispatchEvent('click');
  await expect(button).toHaveAttribute('aria-expanded', 'false');
});

test('画面内判定に未対応でも、本文・スライダー・メニューが使える', async ({ page }) => {
  await page.addInitScript(() => {
    delete window.IntersectionObserver;
    delete window.IntersectionObserverEntry;
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/stage.html');
  await expect(page.locator('body')).toHaveClass(/pace-done/);
  const slides = page.locator('.logo-slide');
  await page.locator('.logo-next').click();
  await expect(slides.nth(1)).toHaveClass(/is-active/);
  await page.locator('.mobile-menu__btn').click();
  await expect(page.locator('.mobile-menu__btn')).toHaveAttribute('aria-expanded', 'true');
  expect(errors).toEqual([]);
});
