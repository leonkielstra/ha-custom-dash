import { expect, test } from '@playwright/test';

test('heat-pump bundle renders the five views and follows operating states without service calls', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/preview/heatpump.html?bundle=1');
  const status = page.locator('home-heat-pump-status-card');
  const flow = page.locator('home-heat-flow-card');
  await expect(status).toContainText('Warm water wordt opgewarmd');
  await expect(status).toContainText('3,50 kW');
  await expect(status).toContainText('Ventilator 42%');
  await expect(flow.locator('path.hot')).toHaveCount(1);
  await expect(flow.locator('.target.active')).toHaveCount(0);
  await expect(
    page.locator('home-metric-card').filter({ hasText: 'Vandaag' }),
  ).toContainText('5 u 12 min');
  await expect(
    page.locator('home-metric-card').filter({ hasText: 'Vandaag' }),
  ).toContainText('44 min');
  await page.locator('#hp-scenario').selectOption('heating');
  await expect(status).toContainText('Woning wordt verwarmd');
  await expect(flow.locator('.target.active')).toHaveCount(1);
  await expect(flow.locator('path.hot')).toHaveCount(0);
  await page.locator('#hp-scenario').selectOption('standby');
  await expect(status).toContainText('Warmtepomp in rust');
  await expect(flow.locator('path.hot, path.running')).toHaveCount(0);
  await page.locator('#hp-scenario').selectOption('fault');
  await expect(status).toContainText('Storing gemeld');
  await expect(flow.locator('path.hot')).toHaveCount(1);
  await page.locator('#hp-scenario').selectOption('unavailable');
  await expect(status).toContainText('Verbindingsprobleem');
  await expect(page.locator('home-system-health-card')).toContainText(
    'Offline',
  );
  await page.locator('#hp-scenario').selectOption('hot-water');
  await page.locator('#hp-language').selectOption('en');
  await expect(status).toContainText('Heating hot water');
  await expect(flow).toContainText('Heating hot water');
  for (const name of [
    'afstelling',
    'warmwater',
    'energie',
    'diagnose',
    'overzicht',
  ]) {
    await page.locator(`[data-view="${name}"]`).click();
    await expect(page.locator(`[data-view="${name}"]`)).toHaveAttribute(
      'aria-current',
      'page',
    );
  }
  expect(errors).toEqual([]);
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { heatPumpPreview: { calls: unknown[] } })
          .heatPumpPreview.calls,
    ),
  ).toEqual([]);
});

test('heat-pump cards match neutral surfaces and remain readable across themes and viewport sizes', async ({
  page,
}) => {
  await page.goto('/preview/heatpump.html?bundle=1');
  for (const [width, theme] of [
    [390, 'dark'],
    [390, 'light'],
    [320, 'dark'],
    [768, 'dark'],
    [1440, 'dark'],
    [1440, 'light'],
  ] as const) {
    await page.setViewportSize({ width, height: 1000 });
    await page.locator('#hp-theme').selectOption(theme);
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    const sections = page.locator('.hp-section');
    const first = (await sections.nth(0).boundingBox())!;
    const second = (await sections.nth(1).boundingBox())!;
    if (width === 1440) {
      expect(second.y).toBeCloseTo(first.y, 0);
      expect(second.width).toBeGreaterThan(first.width * 1.8);
    } else {
      expect(second.y).toBeGreaterThan(first.y);
    }
    const status = page.locator('home-heat-pump-status-card ha-card');
    expect(
      await status.evaluate((el) => getComputedStyle(el).backgroundColor),
    ).toBe(theme === 'dark' ? 'rgb(36, 36, 36)' : 'rgb(255, 253, 248)');
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.locator('.hp-page').screenshot({
      path: `test-results/heatpump-overview-${width}-${theme}.png`,
    });
  }
});

test('heat-flow destination icons stay square and centered on their pipe branches at every card width', async ({
  page,
}) => {
  await page.goto('/preview/heatpump.html?bundle=1');
  const flow = page.locator('home-heat-flow-card');
  for (const [width, theme] of [
    [320, 'dark'],
    [390, 'dark'],
    [390, 'light'],
    [768, 'dark'],
    [1440, 'dark'],
    [1440, 'light'],
  ] as const) {
    await page.setViewportSize({ width, height: 1000 });
    await page.locator('#hp-theme').selectOption(theme);
    for (const scenario of ['standby', 'heating', 'hot-water', 'unavailable']) {
      await page.locator('#hp-scenario').selectOption(scenario);
      await expect(flow.locator('.target ha-icon').first()).toBeVisible();
      const geometry = await flow.evaluate((el) => {
        const root = el.shadowRoot!;
        const svg = root.querySelector('svg')!;
        const matrix = svg.getScreenCTM()!;
        const targets = [...root.querySelectorAll('.target')];
        return {
          width: el.getBoundingClientRect().width,
          scrollWidth: el.scrollWidth,
          rows: targets.map((target, index) => {
            const row = target.getBoundingClientRect();
            const icon = target
              .querySelector('ha-icon')!
              .getBoundingClientRect();
            const details = target
              .querySelector('div')!
              .getBoundingClientRect();
            const branch = new DOMPoint(
              160,
              index === 0 ? 40 : 120,
            ).matrixTransform(matrix);
            return {
              iconWidth: icon.width,
              iconHeight: icon.height,
              iconCenter: icon.y + icon.height / 2,
              rowCenter: row.y + row.height / 2,
              branchY: branch.y,
              branchX: branch.x,
              iconLeft: icon.left,
              iconRight: icon.right,
              detailsLeft: details.left,
            };
          }),
        };
      });
      expect(geometry.scrollWidth).toBeLessThanOrEqual(
        Math.ceil(geometry.width),
      );
      for (const row of geometry.rows) {
        expect(row.iconWidth).toBeCloseTo(40, 0);
        expect(row.iconHeight).toBeCloseTo(40, 0);
        expect(Math.abs(row.iconCenter - row.rowCenter)).toBeLessThan(1);
        expect(Math.abs(row.iconCenter - row.branchY)).toBeLessThan(1);
        expect(row.iconLeft).toBeGreaterThan(row.branchX);
        expect(row.detailsLeft).toBeGreaterThan(row.iconRight);
      }
      expect(geometry.rows[0]!.iconLeft).toBeCloseTo(
        geometry.rows[1]!.iconLeft,
        0,
      );
    }
    await page.locator('#hp-scenario').selectOption('standby');
    await flow.screenshot({
      path: `local/heat-flow-alignment/flow-${width}-${theme}.png`,
    });
  }
});

test('all detail views preserve their data and fit narrow screens with keyboard-accessible tabs', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/preview/heatpump.html?bundle=1');
  for (const theme of ['dark', 'light']) {
    await page.locator('#hp-theme').selectOption(theme);
    for (const name of ['afstelling', 'warmwater', 'energie', 'diagnose']) {
      const tab = page.locator(`[data-view="${name}"]`);
      await tab.focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('.hp-sections')).not.toContainText(
        /NaN|undefined|Invalid Date/,
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      if (name === 'afstelling')
        await expect(page.locator('.hp-sections')).toContainText(/stooklijn/i);
      if (name === 'warmwater')
        await expect(page.locator('.hp-sections')).toContainText(
          'Hygiëneprogramma',
        );
      if (name === 'energie')
        await expect(page.locator('.hp-sections')).toContainText(
          'voortschrijdende 7-daagse rendement',
        );
      if (name === 'diagnose')
        await expect(page.locator('.hp-sections')).toContainText(
          'Condensatierisico',
        );
      await page
        .locator('.hp-page')
        .screenshot({ path: `test-results/heatpump-${name}-320-${theme}.png` });
    }
  }
});

test('the seven mockup states render for visual comparison', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/preview/heatpump.html?bundle=1');
  const flow = page.locator('home-heat-flow-card');
  await page.addStyleTag({
    content: 'home-heat-flow-card { max-width: 560px }',
  });
  for (const [scenario, purpose, targets] of [
    ['heating', 'heating', 2],
    ['hot-water', 'hot_water', 2],
    ['standby', 'standby', 2],
    ['defrost', 'defrost', 2],
    ['auxiliary', 'auxiliary_active', 2],
    ['fault', 'fault', 2],
    ['unavailable', 'offline', 2],
  ] as const) {
    await page.locator('#hp-scenario').selectOption(scenario);
    await expect(flow.locator('ha-card')).toHaveClass(purpose);
    await expect(flow.locator('.target')).toHaveCount(targets);
    await flow.screenshot({ path: `local/heat-flow-states/${scenario}.png` });
  }
});

test('Dutch heat flow labels fit on phones in every mockup state', async ({
  page,
}) => {
  await page.goto('/preview/heatpump.html?bundle=1');
  await page.locator('#hp-language').selectOption('nl');
  const flow = page.locator('home-heat-flow-card');
  for (const width of [320, 390, 430]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const [scenario, purpose] of [
      ['heating', 'heating'],
      ['hot-water', 'hot_water'],
      ['standby', 'standby'],
      ['defrost', 'defrost'],
      ['auxiliary', 'auxiliary_active'],
      ['fault', 'fault'],
      ['unavailable', 'offline'],
    ] as const) {
      await page.locator('#hp-scenario').selectOption(scenario);
      await expect(flow.locator('ha-card')).toHaveClass(purpose);
      if (width === 320)
        await flow.screenshot({
          path: `local/heat-flow-mobile/${scenario}.png`,
        });
      const wrapped = await flow
        .locator('.source-label p, .target strong')
        .evaluateAll((labels) =>
          labels.flatMap((label) => {
            const range = document.createRange();
            range.selectNodeContents(label);
            return range.getClientRects().length > 1 ? [label.textContent] : [];
          }),
        );
      expect.soft(wrapped, `${scenario} at ${width}px`).toEqual([]);
    }
  }
});

test('circuit fits on desktop and scrolls inside its card on phones', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/preview/heatpump.html?bundle=1');
  await page.locator('#hp-scenario').selectOption('heating');
  const card = page.locator('home-heat-pump-circuit-card');
  const summary = page.locator(
    'home-heat-pump-circuit-card + home-metric-card',
  );
  const diagram = card.getByRole('region', {
    name: 'Koudemiddel- en watercircuit',
  });
  const supply = card.locator('[data-reading="supply_temperature"] text');
  await expect(supply).toHaveText('25,9 °C');
  await expect(
    card.locator('[data-reading="discharge_pressure"] text'),
  ).toHaveText('—');
  await expect(card.getByRole('img')).toHaveAccessibleDescription(
    /Compressor inlaatdruk: 3,9 bar/,
  );
  expect(await diagram.evaluate((element) => element.scrollWidth)).toBe(
    await diagram.evaluate((element) => element.clientWidth),
  );
  await expect(card.locator('.scroll-hint')).toBeHidden();
  await card.screenshot({ path: 'local/viessmann-circuit-desktop.png' });

  await expect(summary).toHaveCount(0);
  await page.locator('#hp-layout').selectOption('phone');
  await expect(summary).toBeVisible();
  await page.locator('#hp-layout').selectOption('wide');
  await expect(summary).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 850 });
  await expect(
    summary.getByRole('button', { name: /Buitentemperatuur/ }),
  ).toContainText('9,6 °C');
  await expect(
    summary.getByRole('button', { name: /Waterdebiet/ }),
  ).toContainText('1.430 l/h');
  await expect(
    summary.getByRole('button', { name: /Systeemdruk/ }),
  ).toContainText('1,8 bar');
  const supplyTile = summary.getByRole('button', {
    name: /Aanvoertemperatuur/,
  });
  await expect(supplyTile).toContainText((await supply.textContent()) ?? '');
  await expect(supplyTile).toContainText('Doel 27,9 °C');
  await expect(card.locator('.scroll-hint')).toBeVisible();
  expect(
    await diagram.evaluate((element) => element.scrollWidth),
  ).toBeGreaterThan(await diagram.evaluate((element) => element.clientWidth));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await card.screenshot({ path: 'local/viessmann-circuit-phone.png' });
  await diagram.scrollIntoViewIfNeeded();
  const bounds = (await diagram.boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  for (const [type, relativeX] of [
    ['touchStart', 0.85],
    ['touchMove', 0.65],
    ['touchMove', 0.3],
    ['touchEnd', 0],
  ] as const) {
    await cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints:
        type === 'touchEnd'
          ? []
          : [
              {
                x: bounds.x + bounds.width * relativeX,
                y: bounds.y + bounds.height / 2,
              },
            ],
    });
  }
  await expect
    .poll(() => diagram.evaluate((element) => element.scrollLeft))
    .toBeGreaterThan(0);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await cdp.detach();
  await diagram.evaluate((element) => {
    element.scrollLeft = 0;
  });

  await diagram.focus();
  await diagram.press('ArrowRight');
  await expect
    .poll(() => diagram.evaluate((element) => element.scrollLeft))
    .toBeGreaterThan(0);
  await diagram.evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
  });
  await expect(supply).toBeInViewport();
  await card.screenshot({ path: 'local/viessmann-circuit-phone-water.png' });

  await page.locator('#hp-theme').selectOption('light');
  await page.locator('#hp-language').selectOption('en');
  await expect(card.getByRole('heading')).toHaveText(
    'Refrigerant and water circuit',
  );
  await expect(card.locator('[data-reading="water_flow"] text')).toHaveText(
    '1,430 l/h',
  );
  await page.locator('#hp-scenario').selectOption('defrost');
  await expect(card).toContainText('Defrosting');
  await expect(card.locator('[data-direction="heating"]')).toHaveCount(0);
});
