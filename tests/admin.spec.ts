import { test, expect } from '@playwright/test';

test('admin can add a bar item', async ({ page }) => {
  await page.goto('/admin');
  await page.click('text=ДОБАВИТЬ ТОВАР');
  await page.fill('input[placeholder="Наименование"]', 'Тестовый напиток');
  await page.click('text=ДОБАВИТЬ');
  await expect(page.locator('text=Товар добавлен')).toBeVisible();
});
