import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 1280, height: 720 } });

test('a 300-option prompt keeps Confirm and Cancel in the viewport without scrolling', async ({ page }) => {
  await page.goto('/layout-tests/prompt-harness.html?options=300');
  const dialog = page.getByRole('dialog');
  await dialog.waitFor({ timeout: 90_000 });

  const confirm = dialog.getByRole('button', { name: 'Confirm' });
  const cancel = dialog.getByRole('button', { name: 'Cancel' }).last();
  await expect(confirm).toBeVisible();
  for (const button of [confirm, cancel]) {
    const box = (await button.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(720);
    expect(box.x + box.width).toBeLessThanOrEqual(1280);
  }

  // The option list scrolls inside the dialog; the footer does not move with it.
  const scroll = dialog.getByTestId('server-prompt-scroll');
  expect(await scroll.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  const before = (await confirm.boundingBox())!.y;
  await scroll.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  expect((await confirm.boundingBox())!.y).toBe(before);

  // Filtering narrows 300 options to one, and Confirm stays reachable.
  await dialog.getByTestId('server-prompt-filter').fill('Type 299');
  await expect(dialog.getByRole('radio')).toHaveCount(1);
  await expect(confirm).toBeVisible();
});
