import { css, html, nothing, type PropertyValues } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { BaseCard } from '../ui/base-card';
import { flexibleDevicesConfig } from '../ha/config';
import { flexibleDevices, type FunctionalDevice } from '../ha/flexible-devices';
import { iconOf, nameOf } from '../ha/entities';
import { flexibleText } from '../i18n/flexible-devices';
import type { HomeAssistant } from '../ha/types';

interface Change {
  device: FunctionalDevice;
  target: string | null;
}

export class FlexibleDevicesCard extends BaseCard<
  ReturnType<typeof flexibleDevicesConfig>
> {
  static readonly editorType = 'home-flexible-devices-card';
  static properties = {
    ...BaseCard.properties,
    view: { state: true },
    showInactive: { state: true },
    proposed: { state: true },
    feedback: { state: true },
  };
  static styles = [
    BaseCard.styles,
    css`
      ha-card {
        padding: 14px;
        container-type: inline-size;
      }
      h2 {
        margin-bottom: 6px;
      }
      .summary,
      .views {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 12px;
      }
      .summary {
        font-size: var(--room-meta-size);
        color: var(--room-muted);
      }
      .summary strong {
        color: var(--room-text);
      }
      .views {
        margin-block: 10px 4px;
        gap: 4px;
      }
      .views button[aria-pressed='true'] {
        background: var(--room-active);
        font-weight: 600;
      }
      label {
        display: flex;
        align-items: center;
        gap: 6px;
        min-height: 44px;
      }
      ul {
        margin: 0;
        padding: 0;
        list-style: none;
      }
      li {
        padding: 8px 0;
        border-top: 1px solid var(--room-border);
      }
      .row {
        display: grid;
        grid-template-columns: 44px minmax(0, 1fr);
        align-items: center;
        gap: 4px 8px;
      }
      .row .editor {
        grid-column: 2;
      }
      .info {
        text-align: center;
        background: var(--room-secondary);
      }
      .meta {
        font-size: var(--room-meta-size);
        color: var(--room-muted);
        overflow-wrap: anywhere;
      }
      select {
        width: 100%;
        min-width: 0;
        min-height: 44px;
        font: inherit;
        color: inherit;
        background: var(--room-surface);
        border: 1px solid var(--room-border);
        border-radius: 8px;
        padding: 4px 8px;
      }
      select:focus-visible {
        outline: 3px solid var(--room-accent);
        outline-offset: 2px;
      }
      .confirm {
        padding: 8px;
        background: var(--room-secondary);
        border-radius: 8px;
      }
      @container (min-width: 550px) {
        .row {
          grid-template-columns: 44px minmax(0, 1fr) minmax(160px, 42%);
        }
        .row .editor {
          grid-column: 3;
        }
      }
    `,
  ];
  private view: 'devices' | 'hardware' = 'devices';
  private showInactive = true;
  private proposed?: Change;
  private feedback = '';

  setConfig(config: unknown) {
    this.config = flexibleDevicesConfig(config);
  }

  protected entityIds(hass: HomeAssistant | undefined = this.hass) {
    const data = flexibleDevices(hass);
    return data
      ? [
          ...data.devices.map(({ source }) => source),
          ...(data.pool?.keys() ?? []),
          ...(data.poolId ? [data.poolId] : []),
        ]
      : [];
  }

  protected shouldUpdate(changes: PropertyValues) {
    const previous = changes.get('hass') as HomeAssistant | undefined;
    return (
      previous?.entities !== this.hass?.entities ||
      previous?.devices !== this.hass?.devices ||
      previous?.areas !== this.hass?.areas ||
      previous?.user?.is_admin !== this.hass?.user?.is_admin ||
      super.shouldUpdate(changes)
    );
  }

  private get text() {
    return flexibleText(this.hass?.locale?.language);
  }

  private get editable() {
    return this.hass?.user?.is_admin === true && !this.busy && !this.proposed;
  }

  private name(id: string) {
    const state = this.hass?.states[id];
    return this.hass?.entities?.[id]?.name || (state ? nameOf(state) : id);
  }

  private area(device: FunctionalDevice) {
    return device.area
      ? (this.hass?.areas?.[device.area]?.name ?? device.area)
      : undefined;
  }

  private details(id: string) {
    this.dispatchEvent(
      new CustomEvent('hass-more-info', {
        bubbles: true,
        composed: true,
        detail: { entityId: id },
      }),
    );
  }

  private choose(device: FunctionalDevice, target: string | null) {
    if (!this.editable) return;
    if (
      device.actuator === target &&
      (target !== null || device.status === 'unassigned')
    )
      return;
    this.error = '';
    this.feedback = '';
    const change = { device, target };
    if (device.status === 'unassigned') void this.save(change);
    else this.proposed = change;
  }

  private async save({ device, target }: Change) {
    if (!this.hass?.user?.is_admin || this.busy) return;
    this.proposed = undefined;
    this.error = '';
    this.feedback = '';
    this.busy = true;
    try {
      await this.hass.callService(
        'flexible_devices',
        target ? 'assign' : 'unassign',
        {
          functional_device: device.entity.entity_id,
          expected_assignment:
            device.actuator ??
            (device.status === 'unassigned' ? 'unassigned' : 'missing'),
          ...(target ? { actuator: target, require_available: true } : {}),
        },
      );
      this.feedback = this.text.success;
    } catch (error) {
      this.error =
        typeof error === 'object' &&
        error &&
        'message' in error &&
        typeof error.message === 'string'
          ? error.message
          : this.text.failure;
    } finally {
      this.busy = false;
    }
  }

  protected render() {
    if (!this.config) return nothing;
    const data = flexibleDevices(this.hass);
    const text = this.text;
    const devices = data?.devices ?? [];
    const pool = data?.pool;
    const hardware = [...(pool ?? [])];
    const owners = data?.owners;
    const free = hardware.filter(
      ([id, available]) => available && !owners?.has(id),
    );
    const unassigned = devices.filter(
      (device) => device.status === 'unassigned',
    );
    const offline = devices.filter(
      (device) => device.status === 'unavailable',
    ).length;
    return html`<ha-card>
      <h2>${this.config.title ?? text.title}</h2>
      <p class="summary">
        <span><strong>${hardware.length}</strong> ${text.hardware}</span>
        <span
          ><strong>${hardware.filter(([id]) => owners?.has(id)).length}</strong>
          ${text.assigned}</span
        >
        <span><strong>${free.length}</strong> ${text.free}</span>
        ${offline ? html`<span><strong>${offline}</strong> ${text.assignedUnavailable}</span>` : nothing}
      </p>
      ${!pool ? html`<p class="meta">${text.missingPool}</p>` : nothing}
      ${this.hass?.user?.is_admin === false ? html`<p class="meta">${text.admin}</p>` : nothing}
      <div class="views">
        <button
          aria-pressed=${this.view === 'devices'}
          @click=${() => {
            this.view = 'devices';
          }}
        >
          ${text.devices}
        </button>
        <button
          aria-pressed=${this.view === 'hardware'}
          @click=${() => {
            this.view = 'hardware';
          }}
        >
          ${text.hardware}
        </button>
      </div>
      ${
        this.proposed
          ? html`<div class="confirm" role="group" aria-label=${text.confirm}>
              <p>
                ${this.name(this.proposed.device.entity.entity_id)} ·
                ${text.consequence}
              </p>
              <button @click=${() => this.save(this.proposed!)}>
                ${text.confirm}
              </button>
              <button
                @click=${() => {
                  this.proposed = undefined;
                }}
              >
                ${text.cancel}
              </button>
            </div>`
          : nothing
      }
      <p role="status">${this.busy ? text.loading : this.feedback}</p>
      ${this.error ? html`<p class="error" role="alert">${this.error}</p>` : nothing}
      ${
        this.view === 'devices'
          ? html`
              ${
                devices.length
                  ? html`<label
                      ><input
                        type="checkbox"
                        .checked=${this.showInactive}
                        @change=${(event: Event) => {
                          this.showInactive = (
                            event.target as HTMLInputElement
                          ).checked;
                        }}
                      />${text.showInactive}</label
                    >`
                  : html`<p>${text.noDevices}</p>`
              }
              <ul>
                ${repeat(
                  devices.filter(
                    (device) =>
                      this.showInactive || device.status !== 'unassigned',
                  ),
                  ({ entity }) => entity.entity_id,
                  (device) => {
                    const id = device.entity.entity_id;
                    const name = this.name(id);
                    const current =
                      device.actuator ??
                      (device.status === 'unassigned' ? '' : 'missing');
                    const assignment = device.actuator
                      ? this.name(device.actuator)
                      : current === 'missing'
                        ? text.missing
                        : text.unassigned;
                    return html`<li class="row">
                      ${this.info(id, iconOf(device.entity, this.hass?.entities?.[id]?.icon ?? undefined, id.startsWith('light.') ? 'mdi:lightbulb-outline' : 'mdi:power-socket-eu'))}
                      <div>
                        <h3>${name}</h3>
                        <p class="meta">
                          ${[this.area(device), assignment, device.status !== 'unassigned' ? text[device.status] : undefined].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <select
                        class="editor"
                        aria-label=${`${text.changeAssignment} · ${name}`}
                        .value=${current}
                        ?disabled=${!this.editable}
                        @change=${(event: Event) => {
                          const input = event.target as HTMLSelectElement;
                          const selected = input.value;
                          input.value = current;
                          this.choose(device, selected || null);
                        }}
                      >
                        <option value="" ?selected=${current === ''}>
                          ${text.unassigned}
                        </option>
                        ${current ? html`<option value=${current} selected>${assignment}</option>` : nothing}
                        ${free.map(([actuator]) => html`<option value=${actuator}>${this.name(actuator)} (${actuator})</option>`)}
                      </select>
                    </li>`;
                  },
                )}
              </ul>
            `
          : html`
              ${pool && !hardware.length ? html`<p>${text.noHardware}</p>` : nothing}
              <ul>
                ${repeat(
                  hardware,
                  ([id]) => id,
                  ([id, available]) => {
                    const owner = owners?.get(id);
                    const name = this.name(id);
                    return html`<li class="row">
                      ${this.info(owner?.entity.entity_id ?? id, 'mdi:power-socket-eu')}
                      <div>
                        <h3>${name}</h3>
                        <p class="meta">
                          ${[
                            available ? text.available : text.unavailable,
                            owner
                              ? this.name(owner.entity.entity_id)
                              : text.free,
                            owner && this.area(owner),
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                      ${
                        owner
                          ? html`<button
                              class="editor"
                              ?disabled=${!this.editable}
                              @click=${() => this.choose(owner, null)}
                            >
                              ${text.remove}
                            </button>`
                          : html`<select
                              class="editor"
                              aria-label=${`${text.selectDevice} · ${name}`}
                              ?disabled=${!this.editable || !available || !unassigned.length}
                              @change=${(event: Event) => {
                                const input = event.target as HTMLSelectElement;
                                const device = unassigned.find(
                                  ({ entity }) =>
                                    entity.entity_id === input.value,
                                );
                                input.value = '';
                                if (device) this.choose(device, id);
                              }}
                            >
                              <option value="">${text.selectDevice}</option>
                              ${unassigned.map((device) => html`<option value=${device.entity.entity_id}>${this.name(device.entity.entity_id)} (${device.entity.entity_id})</option>`)}
                            </select>`
                      }
                    </li>`;
                  },
                )}
              </ul>
            `
      }
    </ha-card>`;
  }

  private info(id: string, icon: string) {
    return html`<button
      class="info"
      aria-label=${`${this.text.details} · ${this.name(id)}`}
      @click=${() => this.details(id)}
    >
      <ha-icon .icon=${icon} aria-hidden="true"></ha-icon>
    </button>`;
  }
}
