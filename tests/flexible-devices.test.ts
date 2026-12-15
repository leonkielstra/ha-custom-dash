import { afterEach, expect, it, vi } from 'vitest';
import '../src/index';
import { FlexibleDevicesCard } from '../src/cards/flexible-devices';
import { RoomLightingCard } from '../src/cards/room-lighting';
import { RoomCard } from '../src/cards/room';
import { DeviceCard } from '../src/cards/device';
import { flexibleDevices, roomEntities } from '../src/ha/flexible-devices';
import type { HassEntity, HomeAssistant } from '../src/ha/types';

const tree = 'light.christmas_tree';
const fan = 'switch.bedroom_fan';
const plug = 'switch.plug_one';
const pool = 'sensor.flexible_devices_hardware_pool';
const normal = 'light.ceiling';
const state = (
  entity_id: string,
  value: string,
  attributes = {},
): HassEntity => ({ entity_id, state: value, attributes });
function fixture(assigned = false, offline = false): HomeAssistant {
  return {
    states: {
      [tree]: state(tree, assigned && !offline ? 'on' : 'unavailable', {
        flexible_device: true,
        assigned,
        assignment_status: assigned
          ? offline
            ? 'unavailable'
            : 'available'
          : 'unassigned',
        assigned_entity_id: assigned ? plug : null,
        friendly_name: 'Christmas Tree',
      }),
      [fan]: state(fan, 'unavailable', {
        flexible_device: true,
        assigned: false,
        assignment_status: 'unassigned',
        assigned_entity_id: null,
        friendly_name: 'Bedroom Fan',
      }),
      [plug]: state(plug, offline ? 'unavailable' : 'off', {
        friendly_name: 'Smart Plug',
      }),
      [pool]: state(pool, '1', {
        flexible_hardware_pool: { [plug]: !offline },
      }),
      [normal]: state(normal, 'unavailable', { friendly_name: 'Ceiling' }),
    },
    entities: {
      [tree]: { area_id: 'living_room' },
      [fan]: { area_id: 'bedroom' },
    },
    areas: { living_room: { name: 'Living Room' } },
    user: { is_admin: true },
    callService: vi.fn().mockResolvedValue(undefined),
  };
}
async function mount<
  T extends {
    setConfig(value: unknown): void;
    hass?: HomeAssistant;
    updateComplete: Promise<boolean>;
  } & HTMLElement,
>(card: T, hass: HomeAssistant, config: Record<string, unknown>) {
  card.setConfig(config);
  card.hass = hass;
  document.body.append(card);
  await card.updateComplete;
  return card;
}
function change(select: HTMLSelectElement, value: string) {
  select.value = value;
  select.dispatchEvent(new Event('change'));
}
afterEach(() => document.body.replaceChildren());

it('discovers the pool and keeps ordinary and assigned unavailable lights in room lists', () => {
  const hass = fixture(true, true);
  expect(flexibleDevices(hass)?.pool?.get(plug)).toBe(false);
  expect(flexibleDevices(hass)?.owners.get(plug)?.entity.entity_id).toBe(tree);
  expect(roomEntities(hass, [normal], 'living_room', 'light')).toEqual([
    normal,
    tree,
  ]);
  expect(roomEntities(hass, [plug, fan], 'bedroom', 'switch')).toEqual([]);
  expect(
    roomEntities(fixture(), [normal, tree], 'living_room', 'light'),
  ).toEqual([normal]);
  const absent = { ...hass, states: { [normal]: hass.states[normal] } };
  expect(roomEntities(absent, [normal], 'living_room', 'light')).toEqual([
    normal,
  ]);
  expect(flexibleDevices(absent)?.pool).toBeUndefined();
});

it('updates room controls, actions and summaries as assignments, areas and names change', async () => {
  const initial = fixture();
  const lights = await mount(new RoomLightingCard(), initial, {
    type: 'custom:home-room-lighting-card',
    area: 'living_room',
    lights: [{ entity: normal }],
  });
  const summary = await mount(new RoomCard(), initial, {
    type: 'custom:home-room-card',
    name: 'Living Room',
    area: 'living_room',
    lights: [normal],
  });
  const physical = await mount(new DeviceCard(), initial, {
    type: 'custom:home-device-card',
    entity: plug,
  });
  expect(physical.shadowRoot!.querySelector('ha-card')).toBeNull();
  const rows = () => [
    ...lights.shadowRoot!.querySelectorAll('home-light-control-card'),
  ];
  expect(rows()).toHaveLength(1);
  const update = async (hass: HomeAssistant) => {
    lights.hass = summary.hass = hass;
    await Promise.all([lights.updateComplete, summary.updateComplete]);
  };
  const assigned = fixture(true);
  await update(assigned);
  expect(rows()).toHaveLength(2);
  expect(summary.shadowRoot!.textContent).toContain('1 light group on');
  lights
    .shadowRoot!.querySelector<HTMLButtonElement>('.actions button')!
    .click();
  expect(assigned.callService).toHaveBeenCalledWith('light', 'turn_off', {
    entity_id: [tree],
  });
  const offline = fixture(true, true);
  await update(offline);
  expect(rows()).toHaveLength(2);
  expect(lights.shadowRoot!.textContent).toContain('2 lights unavailable');
  const moved = {
    ...offline,
    entities: { [tree]: { area_id: 'dining_room' } },
  };
  await update(moved);
  expect(rows()).toHaveLength(1);
  await update(assigned);
  const renamed = {
    ...assigned,
    states: {
      ...assigned.states,
      [tree]: state(tree, 'on', {
        ...assigned.states[tree]!.attributes,
        friendly_name: 'Festive Tree',
      }),
    },
  };
  await update(renamed);
  const child = rows()[1] as HTMLElement & { updateComplete: Promise<boolean> };
  await child.updateComplete;
  expect(child.shadowRoot!.textContent).toContain('Festive Tree');
  await update(initial);
  expect(rows()).toHaveLength(1);
});

it('assigns from hardware, reflects state updates and confirms before release', async () => {
  const initial = fixture();
  const card = await mount(new FlexibleDevicesCard(), initial, {
    type: 'custom:home-flexible-devices-card',
  });
  const buttons = () => [...card.shadowRoot!.querySelectorAll('button')];
  expect(card.shadowRoot!.textContent).toContain('Christmas Tree');
  buttons()
    .find((button) => button.textContent?.trim() === 'Hardware')!
    .click();
  await card.updateComplete;
  change(card.shadowRoot!.querySelector('select')!, tree);
  await card.updateComplete;
  expect(initial.callService).toHaveBeenCalledWith(
    'flexible_devices',
    'assign',
    {
      functional_device: tree,
      expected_assignment: 'unassigned',
      actuator: plug,
      require_available: true,
    },
  );
  expect(card.shadowRoot!.textContent).toContain('Free');
  const assigned = fixture(true);
  card.hass = assigned;
  await card.updateComplete;
  buttons()
    .find((button) => button.textContent?.trim() === 'Unassign')!
    .click();
  await card.updateComplete;
  expect(assigned.callService).not.toHaveBeenCalled();
  expect(card.shadowRoot!.textContent).toContain(
    'turns off the previous switch',
  );
  buttons()
    .find((button) => button.textContent?.trim() === 'Confirm change')!
    .click();
  await card.updateComplete;
  expect(assigned.callService).toHaveBeenCalledWith(
    'flexible_devices',
    'unassign',
    {
      functional_device: tree,
      expected_assignment: plug,
    },
  );
});

it('shows actual state and a backend error when an assignment fails', async () => {
  const hass = fixture();
  hass.callService = vi
    .fn()
    .mockRejectedValue({ message: 'This switch is already assigned.' });
  const card = await mount(new FlexibleDevicesCard(), hass, {
    type: 'custom:home-flexible-devices-card',
  });
  const choice = card.shadowRoot!.querySelector('select')!;
  change(choice, plug);
  await vi.waitFor(() =>
    expect(
      card.shadowRoot!.querySelector('[role=alert]')?.textContent,
    ).toContain('already assigned'),
  );
  expect(choice.value).toBe('');
  expect(card.shadowRoot!.textContent).toContain('Unassigned');
  const offline = fixture(true, true);
  card.hass = offline;
  await card.updateComplete;
  expect(card.shadowRoot!.textContent).toContain('Assigned and unavailable');
  expect(card.shadowRoot!.textContent).toContain('Smart Plug');
  card.hass = { ...offline, states: {} };
  await card.updateComplete;
  expect(card.shadowRoot!.textContent).toContain(
    'hardware pool is unavailable',
  );
});

it('keeps a disabled functional entity in management through its native assignment select', () => {
  const hass = fixture(true);
  const original = hass.states[tree]!;
  delete hass.states[tree];
  hass.states['select.tree_assignment'] = state(
    'select.tree_assignment',
    'Smart plug',
    {
      ...original.attributes,
      flexible_device: undefined,
      flexible_assignment_for: tree,
    },
  );
  const result = flexibleDevices(hass)!;
  expect(
    result.devices.find(({ entity }) => entity.entity_id === tree)?.source,
  ).toBe('select.tree_assignment');
  expect(result.owners.get(plug)?.actuator).toBe(plug);
  expect(roomEntities(hass, [], 'living_room', 'light')).toEqual([]);
});
