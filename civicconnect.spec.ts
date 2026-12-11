import { expect, test } from '@playwright/test';

test.describe('CivicConnect End-to-End Workflows', () => {
  test('Public tracking lookup works without exposing citizen PII', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Tracking Identifier').fill('CC-7A2F-91C4-E08B');
    await page.getByRole('button', { name: 'Track' }).click();

    await expect(page).toHaveURL(/\/track\/CC-7A2F-91C4-E08B/);
    await expect(
      page.getByText('Deep pothole near Connaught Outer Circle crosswalk')
    ).toBeVisible();
    await expect(page.getByText('Public Status Timeline')).toBeVisible();
    await expect(page.getByText('citizen.demo@civicconnect.local')).toHaveCount(0);
  });

  test('Citizen submits a complaint, receives tracking ID, and is blocked from authority portal', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Citizen' }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await page.getByRole('link', { name: /Report New Issue/i }).click();

    await expect(page).toHaveURL(/\/report/);
    await page.getByLabel('Short Issue Title').fill('Overflowing garbage bin at Market Square');
    await page
      .getByLabel('Detailed Description')
      .fill('Waste bins near the main gate have not been cleared for three days.');
    await page.getByLabel('Street Address / Landmark').fill('Market Square Gate 1');

    await page.getByRole('button', { name: /Submit Complaint/i }).click();

    await expect(page.getByText('Complaint Registered Successfully')).toBeVisible();
    await expect(
      page.getByText(/CC-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}/).first()
    ).toBeVisible();

    // Unauthorized access check: citizen cannot access authority portal
    await page.goto('/authority');
    await expect(page.getByText('Access Restricted')).toBeVisible();
  });

  test('Officer manages department complaint workflow and Admin manages roles', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Officer' }).click();

    await expect(page).toHaveURL(/\/authority/);
    await expect(page.getByText('Municipal Operations Overview')).toBeVisible();

    await page.getByRole('link', { name: 'Complaints Queue', exact: true }).click();
    await page.getByRole('link', { name: 'Manage' }).first().click();

    await page.getByLabel('Target Status').selectOption('Resolved');
    await page
      .getByLabel('Citizen-Visible Status Remarks')
      .fill('Hot-mix asphalt resurfacing completed and verified.');
    await page.getByRole('button', { name: /Save Workflow Update/i }).click();

    await expect(page.getByText('Workflow updated')).toBeVisible();

    // Sign out and check Admin portal
    await page.getByRole('button', { name: /Sign out/i }).click();
    await page.getByRole('button', { name: 'Admin' }).click();
    await page.getByRole('link', { name: /Admin & Officers/i }).click();

    await expect(page.getByText('Administrator Governance Console')).toBeVisible();
    await expect(page.getByText('Registered Accounts')).toBeVisible();
  });
});
