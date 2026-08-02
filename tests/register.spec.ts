import { test, expect, Page, Locator } from '@playwright/test';

function registrationDialog(page: Page): Locator {
  return page.locator('.modal-registration');
}

function loginDialog(page: Page): Locator {
  return page.locator('.modal-login');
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

function submitButton(dialog: Locator): Locator {
  return dialog.getByRole('button', { name: 'Зареєструватися' });
}

async function assertSubmitBlocked(dialog: Locator): Promise<void> {
  const button = submitButton(dialog);

  if (await button.isDisabled()) {
    await expect(button).toBeDisabled();
    return;
  }

  await button.click();
  await expect(dialog).toBeVisible();
}

async function assertUserNotAuthenticated(page: Page): Promise<void> {
  await page.locator('.user-profile').click();
  await expect(page.getByRole('menuitem', { name: 'Зареєструватися' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Увійти' })).toBeVisible();
  await page.keyboard.press('Escape');
}

async function openLoginForm(page: Page): Promise<void> {
  await page.locator('.user-profile').click();
  await page.getByRole('menuitem', { name: 'Увійти' }).click();
  await expect(loginDialog(page)).toBeVisible();
}

async function fillLoginForm(
  page: Page,
  credentials: { email: string; password: string },
  browserName: string,
): Promise<void> {
  const dialog = loginDialog(page);

  await setTextboxValue(dialog.getByRole('textbox', { name: 'Email' }), credentials.email, browserName);
  await setTextboxValue(dialog.getByRole('textbox', { name: 'Пароль' }), credentials.password, browserName);
  await expect(dialog.getByRole('button', { name: 'Увійти' })).toBeEnabled({ timeout: 15000 });
}

async function assertUserAuthenticated(page: Page): Promise<void> {
  await page.locator('.user-profile').click();
  await expect(page.getByRole('menuitem', { name: 'Зареєструватися' })).not.toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Увійти' })).not.toBeVisible();
  await page.keyboard.press('Escape');
}

async function registerActivatedUser(
  page: Page,
  browserName: string,
): Promise<{ email: string; password: string; isAutoActivated: boolean }> {
  const credentials = {
    email: uniqueEmail(),
    password: 'Test123!',
  };

  await openRegistrationForm(page);
  await fillRegistrationForm(
    page,
    {
      lastName: 'Шевченко',
      firstName: 'Тарас',
      phone: '0501234567',
      email: credentials.email,
      password: credentials.password,
      confirmPassword: credentials.password,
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

  const successToast = page.locator('.ant-message-notice-content').filter({ hasText: /зареєструвалися/i });
  await expect(successToast).toBeVisible();
  const toastText = await successToast.innerText();
  await expect(dialog).not.toBeVisible();

  return {
    ...credentials,
    isAutoActivated: /активовано/i.test(toastText),
  };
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

    await registerActivatedUser(page, browserName);
    await assertUserNotAuthenticated(page);
  });

  test('REG-03b: вхід після реєстрації (лише активований користувач) @optional', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(90000);

    const { email, password, isAutoActivated } = await registerActivatedUser(page, browserName);

    test.skip(
      !isAutoActivated,
      'На цьому середовищі потрібна верифікація email — користувач не активований одразу після реєстрації',
    );

    await openLoginForm(page);

    const loginButton = loginDialog(page).getByRole('button', { name: 'Увійти' });
    await fillLoginForm(page, { email, password }, browserName);

    await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === 'POST' &&
          /\/api\/(signin|login|auth)/i.test(response.url()) &&
          response.ok(),
        { timeout: 30000 },
      ),
      loginButton.click(),
    ]);

    await expect(page.getByText(/залогувалися/i)).toBeVisible();
    await expect(loginDialog(page)).not.toBeVisible();
    await assertUserAuthenticated(page);
  });

  test('REG-04: клієнтська валідація email, телефону та паролю @regression', async ({
    page,
    browserName,
  }) => {
    await openRegistrationForm(page);

    const dialog = registrationDialog(page);
    const emailField = dialog.getByRole('textbox', { name: 'Email' });
    const phoneField = dialog.getByRole('textbox', { name: 'Телефон' });
    const passwordField = dialog.getByRole('textbox', { name: 'Пароль' });

    await setTextboxValue(emailField, 'bad', browserName);
    await expect(dialog.getByText('Некоректний формат email')).toBeVisible();
    await assertSubmitBlocked(dialog);

    await setTextboxValue(emailField, 'test@example.com', browserName);
    await setTextboxValue(phoneField, '501234567', browserName);
    await expect(dialog.getByText('Телефон не відповідає вказаному формату')).toBeVisible();
    await assertSubmitBlocked(dialog);

    await setTextboxValue(phoneField, '0501234567', browserName);
    await setTextboxValue(passwordField, 'short1!', browserName);
    await expect(
      dialog.getByText('Пароль не може бути коротшим, ніж 8 та довшим, ніж 20 символів'),
    ).toBeVisible();
    await assertSubmitBlocked(dialog);
  });

  test('REG-05: помилка при неспівпадінні паролів @smoke', async ({ page, browserName }) => {
    await openRegistrationForm(page);

    const dialog = registrationDialog(page);
    const confirmField = dialog.getByRole('textbox', { name: 'Підтвердження паролю' });

    await setTextboxValue(dialog.getByRole('textbox', { name: 'Прізвище' }), 'Шевченко', browserName);
    await setTextboxValue(dialog.getByRole('textbox', { name: 'Ім`я' }), 'Тарас', browserName);
    await setTextboxValue(dialog.getByRole('textbox', { name: 'Телефон' }), '0501234567', browserName);
    await setTextboxValue(dialog.getByRole('textbox', { name: 'Email' }), uniqueEmail(), browserName);
    await setTextboxValue(dialog.getByRole('textbox', { name: 'Пароль' }), 'Test123!', browserName);
    await setTextboxValue(confirmField, 'Test123!', browserName);
    await dialog.getByText('Реєстрація', { exact: true }).click();
    await expect(submitButton(dialog)).toBeEnabled({ timeout: 15000 });

    await setTextboxValue(confirmField, 'Test1234!', browserName);
    await confirmField.dispatchEvent('blur');
    await dialog.getByText('Реєстрація', { exact: true }).click();

    await expect(dialog.getByText(/еквівалентним значенню поля.*Пароль/i)).toBeVisible();
    await assertSubmitBlocked(dialog);
  });

  test('REG-06: реєстрація з роллю «Керівник» @regression', async ({ page, browserName }) => {
    test.setTimeout(60000);

    await openRegistrationForm(page);

    const dialog = registrationDialog(page);
    const managerRadio = dialog.getByRole('radio', { name: /Керівник/ });

    await dialog.getByText('Керівник', { exact: true }).click();
    await expect(managerRadio).toBeChecked();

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

    await expect(managerRadio).toBeChecked();

    await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().includes('/api/signup') &&
          response.request().method() === 'POST' &&
          response.ok(),
        { timeout: 30000 },
      ),
      submitButton(dialog).click(),
    ]);

    await expect(page.getByText(/зареєструвалися/i)).toBeVisible();
    await expect(dialog).not.toBeVisible();
  });

  test('REG-07: помилка при реєстрації з існуючим email @regression', async ({ page, browserName }) => {
    test.setTimeout(90000);

    const duplicateEmail = uniqueEmail();
    const formData = {
      lastName: 'Шевченко',
      firstName: 'Тарас',
      phone: '0501234567',
      email: duplicateEmail,
      password: 'Test123!',
      confirmPassword: 'Test123!',
    };

    await openRegistrationForm(page);
    await fillRegistrationForm(page, formData, browserName);

    let dialog = registrationDialog(page);
    await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().includes('/api/signup') &&
          response.request().method() === 'POST' &&
          response.ok(),
        { timeout: 30000 },
      ),
      submitButton(dialog).click(),
    ]);

    await expect(page.getByText(/зареєструвалися/i)).toBeVisible();
    await expect(dialog).not.toBeVisible();

    await openRegistrationForm(page);
    dialog = registrationDialog(page);
    await fillRegistrationForm(page, formData, browserName);

    const [signupResponse] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().includes('/api/signup') && response.request().method() === 'POST',
        { timeout: 30000 },
      ),
      submitButton(dialog).click(),
    ]);

    expect(signupResponse.ok()).toBeFalsy();
    await expect(page.getByText(/email.*зареєстрован/i)).toBeVisible();

    if (!(await dialog.isVisible())) {
      await page.keyboard.press('Escape');
      await openRegistrationForm(page);
      dialog = registrationDialog(page);
    }

    await expect(dialog).toBeVisible();
  });

  test('REG-08: наявність OAuth-посилань з role у URL @regression', async ({ page }) => {
    await openRegistrationForm(page);

    const dialog = registrationDialog(page);
    const googleLink = dialog.locator('a[href*="oauth2/authorize/google"]');
    const facebookLink = dialog.locator('a[href*="oauth2/authorize/facebook"]');

    await expect(googleLink).toHaveCount(1);
    await expect(facebookLink).toHaveCount(1);
    await expect(googleLink).toBeVisible();
    await expect(facebookLink).toBeVisible();

    await expect(googleLink).toHaveAttribute('href', /role=ROLE_USER/);
    await expect(facebookLink).toHaveAttribute('href', /role=ROLE_USER/);

    await dialog.getByText('Керівник', { exact: true }).click();

    await expect(googleLink).toHaveAttribute('href', /role=ROLE_MANAGER/);
    await expect(facebookLink).toHaveAttribute('href', /role=ROLE_MANAGER/);
  });
});
