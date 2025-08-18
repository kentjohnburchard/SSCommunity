import { test, expect } from '@playwright/test';

test.describe('Journal Insights', () => {
  // In a real test suite, we would use a beforeEach hook to create a
  // journal entry via an API call to ensure a clean and predictable state.
  // For this example, we'll assume an entry already exists.

  test('should open the insights modal and display AI-generated text', async ({ page }) => {
    await page.goto('/journal');

    // Find the first journal entry card
    const firstEntry = page.getByTestId('journal-card').first();
    await expect(firstEntry).toBeVisible();

    // Click the "Analyze with Aether" button
    await firstEntry.getByRole('button', { name: 'Analyze with Aether' }).click();

    // The modal should appear
    const modal = page.getByTestId('insights-modal');
    await expect(modal).toBeVisible();
    await expect(modal.getByText('AI Insights for')).toBeVisible();

    // Wait for the loading spinner to disappear
    await expect(modal.getByTestId('loading-spinner')).not.toBeVisible({ timeout: 20000 });

    // The modal should contain the insights
    const modalContent = modal.locator('.insights-content-class'); // Replace with actual class
    await expect(modalContent).not.toBeEmpty();
  });
});
