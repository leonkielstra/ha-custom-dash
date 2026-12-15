import { expect, test } from '@playwright/test';
import type { FlexibleDevicesCard } from '../../src/cards/flexible-devices';

test('assignment management fits an iPhone 15 Pro viewport and opens entity details', async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.route('**/flexible-test.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body></body>',
    }),
  );
  await page.goto('/flexible-test.html');
  await page.evaluate(async () => {
    const modulePath = '/src/index.ts';
    await import(modulePath);
    await customElements.whenDefined('home-flexible-devices-card');
    const card = document.createElement(
      'home-flexible-devices-card',
    ) as FlexibleDevicesCard;
    card.setConfig({ type: 'custom:home-flexible-devices-card' });
    card.hass = {
      locale: { language: 'en' },
      themes: { darkMode: true },
      user: { is_admin: true },
      states: {
        'sensor.pool': {
          entity_id: 'sensor.pool',
          state: '1',
          attributes: {
            flexible_hardware_pool: { 'switch.example_plug': true },
          },
        },
        'switch.example_plug': {
          entity_id: 'switch.example_plug',
          state: 'on',
          attributes: { friendly_name: 'Decoration plug' },
        },
        'light.tree': {
          entity_id: 'light.tree',
          state: 'on',
          attributes: {
            friendly_name: 'Christmas Tree',
            flexible_device: true,
            assigned: true,
            assignment_status: 'available',
            assigned_entity_id: 'switch.example_plug',
          },
        },
      },
      callService: async () => undefined,
    };
    document.body.replaceChildren(card);
    card.addEventListener('hass-more-info', (event) => {
      card.dataset.moreInfo = (event as CustomEvent).detail.entityId;
    });
  });
  const card = page.locator('home-flexible-devices-card');
  await expect(card).toHaveAttribute('data-theme', 'dark');
  await expect(card.getByRole('combobox')).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(393);
  await card.getByRole('button', { name: 'Hardware', exact: true }).click();
  await card
    .getByRole('button', { name: 'Entity details · Christmas Tree' })
    .click();
  await expect(card).toHaveAttribute('data-more-info', 'light.tree');
  await card.getByRole('button', { name: 'Unassign', exact: true }).click();
  await expect(
    card.getByRole('group', { name: 'Confirm change' }),
  ).toBeVisible();
  await card.getByRole('button', { name: 'Cancel' }).click();
  await expect(card.getByRole('group', { name: 'Confirm change' })).toHaveCount(
    0,
  );
});
