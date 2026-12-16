import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

for (const sample of ['task', 'concept', 'reference']) {
  test(`${sample} topic has no axe-core violations`, async ({ page }) => {
    await page.getByLabel('Sample topic').selectOption(sample);
    await expect(page.locator('dita-topic h2')).toBeVisible();
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
}

test('a reviewer can comment with the keyboard, then approve after resolving', async ({ page }) => {
  const approve = page.getByRole('button', { name: 'Approve' });
  await page.getByRole('button', { name: 'Comment on Step 2' }).focus();
  await page.keyboard.press('Enter');
  const box = page.getByLabel('Your comment');
  await expect(box).toBeFocused();
  await box.fill('Say which side of the block faces the camera.');
  await page.getByRole('button', { name: 'Add comment' }).click();

  await expect(page.getByRole('button', { name: '1 comment on Step 2' })).toBeVisible();
  await expect(approve).toBeDisabled();

  await page.getByRole('button', { name: 'Resolve' }).click();
  await expect(approve).toBeEnabled();
  await approve.click();
  await expect(page.getByRole('status')).toHaveText('Approved');
});

test('comments survive a reload', async ({ page }) => {
  await page.getByRole('button', { name: 'Comment on Paragraph 1' }).click();
  await page.getByLabel('Your comment').fill('Name the part number earlier.');
  await page.getByRole('button', { name: 'Add comment' }).click();
  await page.reload();
  await expect(page.getByText('Name the part number earlier.')).toBeVisible();
});

test('shows a clear error for XML that is not a DITA topic', async ({ page }) => {
  await page.getByRole('button', { name: 'Load your own XML' }).click();
  await page.getByLabel(/Paste a DITA topic/).fill('<map><topicref href="a.dita"/></map>');
  await page.getByRole('button', { name: 'Load topic' }).click();
  await expect(page.getByRole('alert')).toContainText('root element is <map>');
});
