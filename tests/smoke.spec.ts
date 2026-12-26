import { test, expect } from '@playwright/test';

test.describe('Habitat Layout Creator - Smoke Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    // Wait for the app to load
    await page.waitForLoadState('networkidle');
  });

  test('loads successfully and shows header', async ({ page }) => {
    await expect(page.locator('text=Habitat Layout Creator')).toBeVisible();
    // There are multiple "New Layout" buttons, check one exists
    await expect(page.locator('button:has-text("New Layout")').first()).toBeVisible();
  });

  test('shows sidebar with habitat settings', async ({ page }) => {
    await expect(page.locator('text=Habitat Settings')).toBeVisible();
    await expect(page.locator('text=Mission Parameters')).toBeVisible();
    await expect(page.locator('text=Zone Palette')).toBeVisible();
    await expect(page.locator('text=Actions')).toBeVisible();
  });

  test('can load HOPE Analog preset from dropdown', async ({ page }) => {
    // Select HOPE Analog from the dropdown
    await page.selectOption('select', 'preset-hope');
    // Grid should have cells
    await expect(page.locator('[data-cell]').first()).toBeVisible({ timeout: 10000 });
  });

  test('shows analysis results panel with HOPE Analog', async ({ page }) => {
    await page.selectOption('select', 'preset-hope');
    await expect(page.locator('[data-cell]').first()).toBeVisible({ timeout: 10000 });
    // Results panel should be visible
    await expect(page.locator('text=Analysis Results')).toBeVisible();
    await expect(page.locator('text=Overall Score')).toBeVisible();
  });

  test('can select zone in sidebar', async ({ page }) => {
    await page.selectOption('select', 'preset-hope');
    await expect(page.locator('[data-cell]').first()).toBeVisible({ timeout: 10000 });
    // Click on Sleep zone in sidebar - verify it can be selected
    await page.click('button:has-text("Sleep")');
    // The sleep button should show as selected (has border-space-accent)
    await expect(page.locator('button:has-text("Sleep")')).toHaveClass(/border-space-accent/);
  });

  test('shows score breakdown', async ({ page }) => {
    await page.selectOption('select', 'preset-hope');
    await expect(page.locator('[data-cell]').first()).toBeVisible({ timeout: 10000 });
    // Use exact match for the score breakdown labels
    await expect(page.locator('text=Volume').filter({ hasText: /^Volume$/ })).toBeVisible();
    await expect(page.locator('text=Noise').filter({ hasText: /^Noise$/ })).toBeVisible();
    await expect(page.locator('text=Egress').filter({ hasText: /^Egress$/ })).toBeVisible();
    await expect(page.locator('text=Complete').filter({ hasText: /^Complete$/ })).toBeVisible();
  });

  test('can open rules editor', async ({ page }) => {
    await page.selectOption('select', 'preset-hope');
    await expect(page.locator('[data-cell]').first()).toBeVisible({ timeout: 10000 });
    await page.click('[aria-label="Open rules editor"]');
    await expect(page.locator('text=Rules Editor')).toBeVisible();
    // Use exact match for Volume in rules editor
    await expect(page.locator('text=Volume').filter({ hasText: /^Volume$/ })).toBeVisible();
    await expect(page.locator('text=Noise').filter({ hasText: /^Noise$/ })).toBeVisible();
  });

  test('can run exit blocked scenario', async ({ page }) => {
    await page.selectOption('select', 'preset-hope');
    await expect(page.locator('[data-cell]').first()).toBeVisible({ timeout: 10000 });
    // Click the first Run button (Exit Blocked)
    const runButtons = page.locator('button:has-text("Run")');
    await runButtons.first().click();
    // Check for the Exit Blocked section
    await expect(page.locator('text=Exit Blocked').first()).toBeVisible();
    await expect(page.locator('text=Resilience Score').first()).toBeVisible();
  });

  test('can run fire scenario', async ({ page }) => {
    await page.selectOption('select', 'preset-hope');
    await expect(page.locator('[data-cell]').first()).toBeVisible({ timeout: 10000 });
    // Click the second Run button (Fire)
    const runButtons = page.locator('button:has-text("Run")');
    await runButtons.nth(1).click();
    await expect(page.locator('text=Fire in Zone')).toBeVisible();
    await expect(page.locator('text=Resilience Score').first()).toBeVisible();
  });

  test('shows zone breakdown', async ({ page }) => {
    await page.selectOption('select', 'preset-hope');
    await expect(page.locator('[data-cell]').first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=Zone Breakdown')).toBeVisible();
  });

  test('shows habitat overview', async ({ page }) => {
    await page.selectOption('select', 'preset-hope');
    await expect(page.locator('[data-cell]').first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=Habitat Overview')).toBeVisible();
    // Use exact match for the dt element
    await expect(page.locator('dt:has-text("Crew Size")').first()).toBeVisible();
    await expect(page.locator('dt:has-text("Mission Duration")').first()).toBeVisible();
  });

  // Demo tour test - skipped for now as it renders in a portal
  test.skip('can skip demo tour', async ({ page }) => {
    // The demo tour button is in the sidebar Actions section
    await page.click('text=Start Demo Tour');
    // Check if demo tour appears (may be covered by backdrop)
    await expect(page.locator('text=Mission Control Tour')).toBeVisible({ timeout: 10000 });
    await page.click('text=Skip');
    await expect(page.locator('text=Mission Control Tour')).not.toBeVisible();
  });

  // Click-to-cell mapping: clicking a cell paints it, dragging paints multiple cells
  test('paint cells by click and drag leaves no gaps', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 1200 });
    await page.selectOption('select', 'preset-hope');
    await page.waitForSelector('[data-cell]', { timeout: 10000 });

    // Select Sleep zone
    await page.click('button:has-text("Sleep")');
    await expect(page.locator('button:has-text("Sleep")')).toHaveClass(/border-space-accent/);

    const cellCenter = async (x: number, y: number) => {
      const el = page.locator(`[data-cell="${x},${y}"]`).first();
      await el.scrollIntoViewIfNeeded();
      const b = await el.boundingBox();
      if (!b) throw new Error(`Cell ${x},${y} not found`);
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    };

    // React listens to pointer events, so simulate the drag with real PointerEvents
    // (page.mouse would synthesize mouse events that React does not see).
    const grid = page.locator('[data-grid="inner"]');
    const pointer = (type: 'pointerdown' | 'pointermove' | 'pointerup', x: number, y: number) =>
      grid.dispatchEvent(type, {
        pointerId: 1,
        clientX: x,
        clientY: y,
        bubbles: true,
        cancelable: true,
        pointerType: 'mouse',
        primary: true,
        pressure: 0,
        width: 1,
        height: 1,
      });

    const sleepColor = '74, 144, 217'; // sleep = #4a90d9; hovered cells are rgba(...,0.5)
    const paintedInRow = async (y: number, x0: number, x1: number) =>
      page.evaluate(
        ({ y, x0, x1, color }) => {
          const cells = document.querySelectorAll<HTMLElement>('[data-cell]');
          let count = 0;
          for (const cell of cells) {
            const [cx, cy] = cell.dataset.cell!.split(',').map(Number);
            if (cy === y && cx >= x0 && cx <= x1 && cell.style.backgroundColor.includes(color)) {
              count++;
            }
          }
          return count;
        },
        { y, x0, x1, color: sleepColor }
      );

    // Drag 10 cells with steps: 1 (endpoints only) - Bresenham line-fill must cover every cell.
    {
      const start = await cellCenter(4, 15);
      const end = await cellCenter(13, 15);
      await pointer('pointerdown', start.x, start.y);
      await pointer('pointermove', end.x, end.y);
      await pointer('pointerup', end.x, end.y);
      expect(await paintedInRow(15, 4, 13)).toBe(10);
    }

    // Drag 15 cells (big jump) with steps: 1 - Bresenham line-fill must cover every cell.
    {
      const start = await cellCenter(4, 15);
      const end = await cellCenter(18, 15);
      await pointer('pointerdown', start.x, start.y);
      await pointer('pointermove', end.x, end.y);
      await pointer('pointerup', end.x, end.y);
      expect(await paintedInRow(15, 4, 18)).toBe(15);
    }
  });
});