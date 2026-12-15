import type { HassEntity, HomeAssistant } from './types';

export type AssignmentStatus = 'unassigned' | 'available' | 'unavailable';

export interface FunctionalDevice {
  entity: HassEntity;
  source: string;
  status: AssignmentStatus;
  actuator: string | null;
  area?: string;
}

export function entityArea(hass: HomeAssistant, id: string) {
  const entry = hass.entities?.[id];
  return (
    entry?.area_id ??
    (entry?.device_id ? hass.devices?.[entry.device_id]?.area_id : undefined) ??
    undefined
  );
}

const snapshots = new WeakMap<
  HomeAssistant,
  ReturnType<typeof readFlexibleDevices>
>();

function readFlexibleDevices(hass: HomeAssistant) {
  const devices: FunctionalDevice[] = [];
  let pool: Map<string, boolean> | undefined;
  let poolId: string | undefined;
  for (const entity of Object.values(hass.states)) {
    if (!entity) continue;
    const attrs = entity.attributes;
    const linked = attrs.flexible_assignment_for;
    const functional =
      attrs.flexible_device === true
        ? entity
        : entity.entity_id.startsWith('select.') &&
            typeof linked === 'string' &&
            !hass.states[linked]
          ? { entity_id: linked, state: 'unavailable', attributes: attrs }
          : undefined;
    if (functional && /^(light|switch)\./.test(functional.entity_id)) {
      const status = attrs.assignment_status;
      if (
        status === 'unassigned' ||
        status === 'available' ||
        status === 'unavailable'
      ) {
        devices.push({
          entity: functional,
          source: entity.entity_id,
          status,
          actuator:
            typeof attrs.assigned_entity_id === 'string'
              ? attrs.assigned_entity_id
              : null,
          area: entityArea(hass, functional.entity_id),
        });
      }
    }
    const hardware = attrs.flexible_hardware_pool;
    if (
      entity.entity_id.startsWith('sensor.') &&
      hardware &&
      typeof hardware === 'object' &&
      !Array.isArray(hardware)
    ) {
      poolId = entity.entity_id;
      pool = new Map(
        Object.entries(hardware).filter(
          (entry): entry is [string, boolean] =>
            /^switch\.[a-z0-9_]+$/.test(entry[0]) &&
            typeof entry[1] === 'boolean',
        ),
      );
    }
  }
  return {
    devices,
    pool,
    poolId,
    owners: new Map(
      devices.flatMap((item) =>
        item.actuator ? [[item.actuator, item] as const] : [],
      ),
    ),
  };
}

export function flexibleDevices(hass?: HomeAssistant) {
  if (!hass) return undefined;
  let snapshot = snapshots.get(hass);
  if (!snapshot) {
    snapshot = readFlexibleDevices(hass);
    snapshots.set(hass, snapshot);
  }
  return snapshot;
}

export function showInRoom(hass: HomeAssistant | undefined, id: string) {
  const attrs = hass?.states[id]?.attributes;
  if (attrs?.flexible_device === true && attrs.assigned === false) return false;
  if (!id.startsWith('switch.')) return true;
  const data = flexibleDevices(hass);
  return !data?.pool?.has(id) && !data?.owners.has(id);
}

export function roomEntities(
  hass: HomeAssistant | undefined,
  configured: string[],
  area: string | undefined,
  domain: 'light' | 'switch',
) {
  const ids = new Set(
    configured.filter(
      (id) =>
        showInRoom(hass, id) &&
        (!area ||
          !hass ||
          !hass.entities?.[id] ||
          hass.states[id]?.attributes.flexible_device !== true ||
          entityArea(hass, id) === area),
    ),
  );
  if (area)
    for (const { entity, status, area: entityArea } of flexibleDevices(hass)
      ?.devices ?? []) {
      if (
        entityArea === area &&
        hass?.states[entity.entity_id] &&
        status !== 'unassigned' &&
        entity.entity_id.startsWith(`${domain}.`)
      )
        ids.add(entity.entity_id);
    }
  return [...ids];
}
