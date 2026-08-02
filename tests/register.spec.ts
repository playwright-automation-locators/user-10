import { test, expect, Page, Locator } from '@playwright/test';

function registrationDialog(page: Page): Locator {
  return page.getByRole('dialog');
}

async function openRegistrationForm(page: Page): Promise<void> {
  await page.goto('');
  await page.getByRole('button', { name: 'Додати гурток' }).waitFor({ state: 'visible' });
  await page.locator('.user-profile').click();
  await page.getByRole('menuitem', { name: 'Зареєструватися' }).click();
  await expect(registrationDialog(page)).toBeVisible();
}

test.describe('Реєстрація / Registration', () => {
  test('REG-01: відкриває модалку реєстрації @smoke', async ({ page }) => {
    await openRegistrationForm(page);

    const dialog = registrationDialog(page);
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Реєстрація', { exact: true })).toHaveCount(1);

    const fields = [
      'Прізвище',
      'Ім`я',
      'Телефон',
      'Email',
      'Пароль',
      'Підтвердження паролю',
    ];

    for (const label of fields) {
      await expect(dialog.getByRole('textbox', { name: label })).toHaveCount(1);
    }

    await expect(dialog.getByRole('radio', { name: /Відвідувач/ })).toBeChecked();
    await expect(dialog.getByText('Керівник', { exact: true })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Зареєструватися' })).toBeVisible();
  });

  test('REG-02: кнопка «Зареєструватися» неактивна на порожній формі @smoke', async ({ page }) => {
    await openRegistrationForm(page);

    await expect(
      registrationDialog(page).getByRole('button', { name: 'Зареєструватися' }),
    ).toBeDisabled();
  });
});
