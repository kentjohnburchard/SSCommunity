import { test, expect } from '@playwright/test';

test.describe('AI Assistant', () => {
  test('should send a message and receive a response', async ({ page }) => {
    await page.goto('/ai-assistant');

    // Wait for the component to load
    await expect(page.getByText('Aether Assistant')).toBeVisible();

    // Send a simple text message
    await page.getByPlaceholder('Ask Aether anything...').fill('Hello, Aether!');
    await page.getByTestId('send-button').click();

    // The user's message should appear
    await expect(page.getByText('Hello, Aether!')).toBeVisible();

    // Wait for the AI's response
    // We'll wait for the loading spinner to disappear, indicating the response is complete
    await expect(page.getByTestId('loading-spinner')).not.toBeVisible({ timeout: 20000 });

    // The response should be in a message from the assistant
    const assistantMessages = await page.getByTestId('assistant-message');
    const lastMessage = assistantMessages.last();
    await expect(lastMessage).not.toBeEmpty();
  });

  test('should upload a file and get an analysis', async ({ page }) => {
    await page.goto('/ai-assistant');

    // Wait for the component to load
    await expect(page.getByText('Aether Assistant')).toBeVisible();

    // Select a file
    const fileChooserPromise = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Attach file' }).click(); // Assuming a label for the button
    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles({
      name: 'test.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('This is a test file for the AI to analyze.'),
    });

    // The selected file should be visible
    await expect(page.getByText('test.txt')).toBeVisible();

    // Send a message with the file
    await page.getByPlaceholder('Ask Aether anything...').fill('What is in this file?');
    await page.getByTestId('send-button').click();

    // The user's message should appear
    await expect(page.getByText('What is in this file?')).toBeVisible();
    await expect(page.getByText('[File attached: test.txt]')).toBeVisible();

    // Wait for the AI's response
    await expect(page.getByTestId('loading-spinner')).not.toBeVisible({ timeout: 20000 });

    // The response should mention the file content
    const assistantMessages = await page.getByTestId('assistant-message');
    const lastMessage = assistantMessages.last();
    await expect(lastMessage).toContainText('test file');
  });
});
