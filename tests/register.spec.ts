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

function uniqueEmail(): string {
  const suffix = Math.random().toString(36).slice(2, 8);
  return `qa.reg3.${Date.now()}.${suffix}@gmail.com`;
}

async function setTextboxValue(field: Locator, value: string, browserName: string): Promise<void> {
  if (browserName === 'firefox') {
    await field.evaluate((element, val) => {
      const input = element as HTMLInputElement;
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(input, val);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, value);
    await field.dispatchEvent('blur');
    return;
  }

  await field.click();
  await field.fill(value);
  await field.dispatchEvent('blur');
}

async function fillRegistrationForm(
  page: Page,
  data: {
    lastName: string;
    firstName: string;
    phone: string;
    email: string;
    password: string;
    confirmPassword: string;
  },
  browserName: string,
): Promise<void> {
  const dialog = registrationDialog(page);

  await setTextboxValue(dialog.getByRole('textbox', { name: 'Прізвище' }), data.lastName, browserName);
  await setTextboxValue(dialog.getByRole('textbox', { name: 'Ім`я' }), data.firstName, browserName);
  await setTextboxValue(dialog.getByRole('textbox', { name: 'Телефон' }), data.phone, browserName);
  await setTextboxValue(dialog.getByRole('textbox', { name: 'Email' }), data.email, browserName);
  await setTextboxValue(dialog.getByRole('textbox', { name: 'Пароль' }), data.password, browserName);
  await setTextboxValue(
    dialog.getByRole('textbox', { name: 'Підтвердження паролю' }),
    data.confirmPassword,
    browserName,
  );

  await dialog.getByText('Реєстрація', { exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Зареєструватися' })).toBeEnabled({ timeout: 15000 });
}

async function assertUserNotAuthenticated(page: Page): Promise<void> {
  await page.locator('.user-profile').click();
  await expect(page.getByRole('menuitem', { name: 'Зареєструватися' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Увійти' })).toBeVisible();
  await page.keyboard.press('Escape');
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

  test('REG-03: успішна реєстрація нового користувача @smoke', async ({ page, browserName }) => {
    test.setTimeout(60000);

    await openRegistrationForm(page);

    await fillRegistrationForm(
      page,
      {
        lastName: 'Шевченко',
        firstName: 'Тарас',
        phone: '0501234567',
        email: uniqueEmail(),
        password: 'Test123!',
        confirmPassword: 'Test123!',
      },
      browserName,
    );

    const dialog = registrationDialog(page);
    const submitButton = dialog.getByRole('button', { name: 'Зареєструватися' });

    await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().includes('/api/signup') &&
          response.request().method() === 'POST' &&
          response.ok(),
        { timeout: 30000 },
      ),
      submitButton.click(),
    ]);

    await expect(page.getByText(/зареєструвалися/i)).toBeVisible();
    await expect(dialog).not.toBeVisible();
    await assertUserNotAuthenticated(page);
  });
});
