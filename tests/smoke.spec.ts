import { test, expect } from '@playwright/test';

test.describe('Habitat Layout Creator - Smoke Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
  });

  test('loads successfully and shows header', async ({ page }) => {
    await expect(page.locator('text=Habitat Layout Creator')).toBeVisible();
    await expect(page.locator('button:has-text("New Layout")').first()).toBeVisible();
  });

  test('shows sidebar with habitat settings', async ({ page }) => {
    await expect(page.locator('text=Habitat Settings')).toBeVisible();
    await expect(page.locator('text=Mission Parameters')).toBeVisible();
    await expect(page.locator('text=Zone Palette')).toBeVisible();
    await expect(page.locator('text=Actions')).toBeVisible();
  });

  test('can load HOPE Analog preset from dropdown', async ({ page }) => {
    await page.getByTestId('preset-select').selectOption('preset-hope');
    await expect(page.locator('[data-cell]').first()).toBeVisible({ timeout: 10000 });
  });

  test('shows analysis results panel with HOPE Analog', async ({ page }) => {
    await page.getByTestId('preset-select').selectOption('preset-hope');
    await expect(page.locator('[data-cell]').first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=Analysis Results')).toBeVisible();
    await expect(page.locator('text=Overall Score')).toBeVisible();
  });

  test('can select zone in sidebar', async ({ page }) => {
    await page.getByTestId('preset-select').selectOption('preset-hope');
    await expect(page.locator('[data-cell]').first()).toBeVisible({ timeout: 10000 });
    await page.click('button:has-text("Sleep")');
    await expect(page.locator('button:has-text("Sleep")')).toHaveClass(/border-space-accent/);
  });

  test('shows score breakdown', async ({ page }) => {
    await page.getByTestId('preset-select').selectOption('preset-hope');
    await expect(page.locator('[data-cell]').first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=Volume').filter({ hasText: /^Volume$/ })).toBeVisible();
    await expect(page.locator('text=Noise').filter({ hasText: /^Noise$/ })).toBeVisible();
    await expect(page.locator('text=Egress').filter({ hasText: /^Egress$/ })).toBeVisible();
    await expect(page.locator('text=Complete').filter({ hasText: /^Complete$/ })).toBeVisible();
  });

  test('can open rules editor', async ({ page }) => {
    await page.getByTestId('preset-select').selectOption('preset-hope');
    await expect(page.locator('[data-cell]').first()).toBeVisible({ timeout: 10000 });
    await page.click('[aria-label="Open rules editor"]');
    await expect(page.locator('text=Rules Editor')).toBeVisible();
    await expect(page.locator('text=Volume').filter({ hasText: /^Volume$/ })).toBeVisible();
    await expect(page.locator('text=Noise').filter({ hasText: /^Noise$/ })).toBeVisible();
  });

  test('can run exit blocked scenario', async ({ page }) => {
    await page.getByTestId('preset-select').selectOption('preset-hope');
    await expect(page.locator('[data-cell]').first()).toBeVisible({ timeout: 10000 });
    const runButtons = page.locator('button:has-text("Run")');
    await runButtons.first().click();
    await expect(page.locator('text=Exit Blocked').first()).toBeVisible();
    await expect(page.locator('text=Resilience Score').first()).toBeVisible();
  });

  test('can run fire scenario', async ({ page }) => {
    await page.getByTestId('preset-select').selectOption('preset-hope');
    await expect(page.locator('[data-cell]').first()).toBeVisible({ timeout: 10000 });
    const runButtons = page.locator('button:has-text("Run")');
    await runButtons.nth(1).click();
    await expect(page.locator('text=Fire in Zone')).toBeVisible();
    await expect(page.locator('text=Resilience Score').first()).toBeVisible();
  });

  test('shows zone breakdown', async ({ page }) => {
    await page.getByTestId('preset-select').selectOption('preset-hope');
    await expect(page.locator('[data-cell]').first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=Zone Breakdown')).toBeVisible();
  });

  test('shows habitat overview', async ({ page }) => {
    await page.getByTestId('preset-select').selectOption('preset-hope');
    await expect(page.locator('[data-cell]').first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=Habitat Overview')).toBeVisible();
    await expect(page.locator('dt:has-text("Crew Size")').first()).toBeVisible();
    await expect(page.locator('dt:has-text("Mission Duration")').first()).toBeVisible();
  });

  test.skip('can skip demo tour', async ({ page }) => {
    await page.click('text=Start Demo Tour');
    await expect(page.locator('text=Mission Control Tour')).toBeVisible({ timeout: 10000 });
    await page.click('text=Skip');
    await expect(page.locator('text=Mission Control Tour')).not.toBeVisible();
  });

  const selectSleep = async (page: import('@playwright/test').Page) => {
    await page.click('aside button:has-text("Sleep")');
    await expect(page.locator('aside button:has-text("Sleep")')).toHaveClass(/border-space-accent/);
  };

  const cellCenter = async (page: import('@playwright/test').Page, x: number, y: number) => {
    const el = page.locator(`[data-cell="${x},${y}"]`).first();
    await el.scrollIntoViewIfNeeded();
    const b = await el.boundingBox();
    if (!b) throw new Error('Cell not found');
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };

  const paintedCellsInRow = async (
    page: import('@playwright/test').Page,
    y: number,
    x0: number,
    x1: number,
    colorSubstring: string
  ) => {
    return page.evaluate(
      ({ y, x0, x1, colorSubstring }) => {
        const cells = document.querySelectorAll<HTMLElement>('[data-cell]');
        let count = 0;
        for (const cell of cells) {
          const [cx, cy] = cell.dataset.cell!.split(',').map(Number);
          if (cy === y && cx >= x0 && cx <= x1 && cell.style.backgroundColor.includes(colorSubstring)) {
            count++;
          }
        }
        return count;
      },
      { y, x0, x1, colorSubstring }
    );
  };

  const sleepColor = '74, 144, 217';

  test('paint cells by click and drag leaves no gaps', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.click('aside button:has-text("New Layout")');
    await page.waitForSelector('[data-cell]', { timeout: 10000 });
    await selectSleep(page);

    const start = await cellCenter(page, 6, 12);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    for (let x = 7; x <= 16; x++) {
      const c = await cellCenter(page, x, 12);
      await page.mouse.move(c.x, c.y);
    }
    await page.mouse.up();

    expect(await paintedCellsInRow(page, 12, 6, 16, sleepColor)).toBe(11);
  });

  test('paint cells diagonally leaves no gaps', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.click('aside button:has-text("New Layout")');
    await page.waitForSelector('[data-cell]', { timeout: 10000 });
    await selectSleep(page);

    const start = await cellCenter(page, 6, 6);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    for (let i = 1; i <= 6; i++) {
      const c = await cellCenter(page, 6 + i, 6 + i);
      await page.mouse.move(c.x, c.y);
    }
    await page.mouse.up();

    let painted = 0;
    for (let i = 0; i <= 6; i++) {
      const cell = page.locator(`[data-cell="${6 + i},${6 + i}"]`);
      const style = await cell.evaluate((el: HTMLElement) => el.style.backgroundColor);
      if (style.includes(sleepColor)) painted++;
    }
    expect(painted).toBe(7);
  });

  test('right-click erases a painted cell', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.click('aside button:has-text("New Layout")');
    await page.waitForSelector('[data-cell]', { timeout: 10000 });
    await selectSleep(page);

    const c = await cellCenter(page, 10, 10);

    // Paint cell using real mouse events
    await page.mouse.move(c.x, c.y);
    await page.mouse.down();
    await page.mouse.up();

    expect(await paintedCellsInRow(page, 10, 10, 10, sleepColor)).toBe(1);

    // Right-click: dispatch a real pointerdown with button:2 on the cell so
    // Grid's handlePointerDown (e.button === 2) erases it.
    await page.locator('[data-cell="10,10"]').dispatchEvent('mousedown', {
      pointerId: 1,
      clientX: c.x,
      clientY: c.y,
      button: 2,
      bubbles: true,
      cancelable: true,
      pointerType: 'mouse',
      primary: true,
      pressure: 0,
      width: 1,
      height: 1,
    });
    // Move mouse away so the hover overlay no longer masks the cleared cell.
    const away = await cellCenter(page, 5, 5);
    await page.mouse.move(away.x, away.y);

    expect(await paintedCellsInRow(page, 10, 10, 10, sleepColor)).toBe(0);
  });

  test('Ctrl+Z reverts whole stroke, Ctrl+Y restores it', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.click('aside button:has-text("New Layout")');
    await page.waitForSelector('[data-cell]', { timeout: 10000 });
    await selectSleep(page);

    const start = await cellCenter(page, 6, 12);
    const end = await cellCenter(page, 16, 12);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    // Wait for React to process startPainting (cell painted + isPainting=true)
    await page.waitForFunction(() => {
      const cell = document.querySelector('[data-cell="6,12"]');
      return !!cell && cell.style.backgroundColor.includes('74, 144, 217');
    });
    // Move one cell at a time so React processes each pointermove
    for (let x = 7; x <= 16; x++) {
      const c = await cellCenter(page, x, 12);
      await page.mouse.move(c.x, c.y);
    }
    await page.mouse.up();

    expect(await paintedCellsInRow(page, 12, 6, 16, sleepColor)).toBe(11);

    // Dispatch Ctrl+Z on the grid element so React's key listener receives it
    await page.evaluate(() => {
      document.querySelector('[data-testid="grid-inner"]').dispatchEvent(new KeyboardEvent('keydown', {
        key: 'z', ctrlKey: true, code: 'KeyZ',
        bubbles: true, cancelable: true,
      }));
    });

    expect(await paintedCellsInRow(page, 12, 6, 16, sleepColor)).toBe(0);

    // Dispatch Ctrl+Y on the grid element so React's key listener receives it
    await page.evaluate(() => {
      document.querySelector('[data-testid="grid-inner"]').dispatchEvent(new KeyboardEvent('keydown', {
        key: 'y', ctrlKey: true, code: 'KeyY',
        bubbles: true, cancelable: true,
      }));
    });

    expect(await paintedCellsInRow(page, 12, 6, 16, sleepColor)).toBe(11);
  });

  test('applying a suggestion can be undone', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.getByTestId('preset-select').selectOption('preset-hope-flawed');
    await page.waitForSelector('[data-cell]', { timeout: 10000 });
    // Give React time to compute suggestions from the new layout
    await page.waitForFunction(() => {
      return !!Array.from(document.querySelectorAll('button')).some(
        b => b.textContent && b.textContent.includes('Apply')
      );
    }, { timeout: 10000 });
    await expect(page.locator('text=Analysis Results')).toBeVisible();

    const cellsBefore = await page.locator('[data-cell]').count();

    const applyButtons = page.locator('button').filter({ hasText: 'Apply' });
    await expect(applyButtons.first()).toBeVisible({ timeout: 10000 });
    await applyButtons.first().click();

    await expect(page.locator('text=Analysis Results')).toBeVisible();

    // Dispatch Ctrl+Z on the grid element so React's key listener receives it
    await page.evaluate(() => {
      document.querySelector('[data-testid="grid-inner"]').dispatchEvent(new KeyboardEvent('keydown', {
        key: 'z', ctrlKey: true, code: 'KeyZ',
        bubbles: true, cancelable: true,
      }));
    });

    await expect(page.locator('[data-cell]')).toHaveCount(cellsBefore);
  });

  test('loading a preset can be undone', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.click('aside button:has-text("New Layout")');
    await page.waitForSelector('[data-cell]', { timeout: 10000 });

    const cellsBefore = await page.locator('[data-cell]').count();

    await page.getByTestId('preset-select').selectOption('preset-hope');
    await page.waitForSelector('[data-cell]', { timeout: 10000 });

    await expect(page.locator('[data-cell]')).not.toHaveCount(cellsBefore);

    // Dispatch Ctrl+Z on the grid element so React's key listener receives it
    await page.evaluate(() => {
      document.querySelector('[data-testid="grid-inner"]').dispatchEvent(new KeyboardEvent('keydown', {
        key: 'z', ctrlKey: true, code: 'KeyZ',
        bubbles: true, cancelable: true,
      }));
    });

    await expect(page.locator('[data-cell]')).toHaveCount(cellsBefore);
  });
});
