import { test, expect } from '@playwright/test';

test.describe('GEOSIM Browser Smoke Tests', () => {
  test('renders globe, HUD tickers, dossiers, analytics tabs, and causal inspector', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');

    // 1. Wait for simulation worker to finish initial tick-0 snapshot
    await expect(page.getByText('BRENT PROXY')).toBeVisible();
    await expect(page.getByText('ILLUSTRATIVE SIMULATION — NOT A FORECAST')).toBeVisible();
    await expect(page.getByTestId('globe-canvas-container').locator('canvas')).toBeVisible();

    // 2. Step simulation to T+2 (Hormuz closes at T+2)
    const stepBtn = page.getByTestId('btn-step');
    await expect(stepBtn).toBeEnabled();
    await stepBtn.click();
    await expect(page.getByRole('banner').getByText('T+1')).toBeVisible({ timeout: 10_000 });
    await stepBtn.click();
    await expect(page.getByRole('banner').getByText('T+2')).toBeVisible({ timeout: 10_000 });

    // Verify Hormuz shock event appeared in Situation Feed at T+2
    await expect(page.getByText(/Strait of Hormuz status changed to CLOSED/i)).toBeVisible({
      timeout: 10_000,
    });

    // Step to T+3 and verify price/stockpile cascade + Causal Chain Inspector
    await stepBtn.click();
    await expect(page.getByRole('banner').getByText('T+3')).toBeVisible({ timeout: 10_000 });

    // 3. Click a price event to open Causal Chain Inspector modal
    await page.getByText(/CRUDE price moves/i).first().click();
    await expect(page.getByTestId('causal-modal')).toBeVisible();
    await page.getByTestId('causal-modal').getByRole('button', { name: '✕' }).click();
    await expect(page.getByTestId('causal-modal')).toBeHidden();

    // 4. Open a country dossier and trigger L3 port zoom
    await page.getByTestId('quick-country-CHN').click();
    await expect(page.getByTestId('country-dossier')).toBeVisible();
    await page.getByRole('button', { name: 'PORT L3' }).click();
    await expect(page.getByTestId('zoom-tier')).toHaveText('L3 PORT', { timeout: 5_000 });

    // 5. Switch Right Briefing Panel tabs: BRIEF and CHARTS
    await page.getByTestId('right-tab-brief').click();
    await expect(page.getByTestId('situation-brief')).toBeVisible();
    await page.getByTestId('right-tab-charts').click();
    await expect(page.getByTestId('charts-panel')).toBeVisible();

    // 6. Switch Center Analytics tabs: Trade Sankey, Matrix, Dyad Network
    await page.getByTestId('tab-sankey').click();
    await expect(page.getByTestId('trade-sankey')).toBeVisible();

    await page.getByTestId('tab-matrix').click();
    await expect(page.getByTestId('trade-matrix')).toBeVisible();

    await page.getByTestId('tab-dyads').click();
    await expect(page.getByTestId('dyad-network')).toBeVisible();

    // Return to globe and switch scenario
    await page.getByTestId('tab-globe').click();
    await page.getByTestId('scenario-red_sea_disruption').click();
    await expect(page.getByRole('banner').getByText('T+0')).toBeVisible({ timeout: 10_000 });

    expect(pageErrors).toEqual([]);
  });
});
