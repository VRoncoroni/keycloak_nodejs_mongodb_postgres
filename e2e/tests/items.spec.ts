import { expect, test, type Page } from '@playwright/test';
import { env, testUser } from '../env';

async function login(page: Page) {
  await page.goto('/');
  // Unauthenticated users are redirected to the Keycloak login page.
  await expect(page).toHaveURL(new RegExp(`^${env.keycloakUrl}/realms/${env.realm}/`));
  await page.getByLabel(/username or email/i).fill(testUser.username);
  await page.getByLabel('Password', { exact: true }).fill(testUser.password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page.getByRole('heading', { name: 'React List App' })).toBeVisible();
}

test('the API rejects anonymous requests', async ({ request }) => {
  const response = await request.get(`${env.apiUrl}/api/me/items`);
  expect(response.status()).toBe(401);
});

test('a user logs in, manages its list and logs out', async ({ page }) => {
  // Catches Content-Security-Policy violations and runtime errors of the frontend.
  const consoleErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(error.message));

  await login(page);
  await expect(page.getByRole('heading', { name: testUser.firstName })).toBeVisible();

  // First visit: the list does not exist yet.
  await page.getByRole('button', { name: /create my list/i }).click();
  await expect(page.getByText('Your list is empty.')).toBeVisible();

  const input = page.getByLabel('New item');
  for (const item of ['milk', 'eggs', 'bread']) {
    await input.fill(item);
    await input.press('Enter');
    await expect(page.getByRole('listitem').filter({ hasText: item })).toBeVisible();
  }

  await page.getByRole('button', { name: 'Remove eggs' }).click();
  const items = page.getByRole('list', { name: 'Items' }).getByRole('listitem');
  await expect(items).toHaveText(['milk', 'bread']);

  // The list is persisted by the API.
  await page.reload();
  await expect(items).toHaveText(['milk', 'bread']);

  await page.getByRole('button', { name: 'Logout' }).click();
  await expect(page).toHaveURL(new RegExp(`^${env.keycloakUrl}/`));
  await page.goto('/');
  await expect(page.getByLabel('Password', { exact: true })).toBeVisible();

  // The first request of a new user legitimately returns 404 (list not created yet).
  expect(consoleErrors.filter((error) => !error.includes('404'))).toEqual([]);
});
