import { css, html, nothing } from 'lit';
import { BaseCard } from '../ui/base-card';
import { roomConfig } from '../ha/config';
import { sensorValue } from '../ha/entities';
import type { HomeAssistant, IconTone, RoomConfig } from '../ha/types';
import { roomEntities } from '../ha/flexible-devices';
import { roomLights } from '../ha/overview';

const iconTones: Record<string, IconTone> = {
  'mdi:sofa-outline': 'teal',
  'mdi:countertop-outline': 'sand',
  'mdi:door-open': 'blue',
  'mdi:coat-rack': 'sand',
  'mdi:stairs': 'blue',
  'mdi:washing-machine': 'blue',
  'mdi:desk': 'blue',
  'mdi:bed-outline': 'violet',
  'mdi:shower': 'blue',
  'mdi:home-roof': 'sand',
  'mdi:flower-outline': 'teal',
  'mdi:car-outline': 'sand',
};

export class RoomCard extends BaseCard<RoomConfig> {
  static readonly editorType = 'home-room-card' as const;
  static styles = [
    BaseCard.styles,
    css`
      :host {
        height: 100%;
        min-width: 0;
        container: room-shortcut / inline-size;
      }
      ha-card {
        height: 100%;
      }
      .room {
        display: grid;
        grid-template-columns: 40px minmax(0, 1fr) 20px;
        align-items: center;
        column-gap: 10px;
        padding: 8px;
        min-height: 60px;
        height: 100%;
        border-radius: inherit;
        color: inherit;
        text-decoration: none;
      }
      a:focus-visible {
        outline: 3px solid var(--room-accent);
        outline-offset: 2px;
      }
      a:active {
        outline: 1px solid var(--room-accent);
        outline-offset: -1px;
      }
      .icon-box {
        width: 40px;
        height: 40px;
        border-radius: 11px;
      }
      ha-icon {
        width: 24px;
        height: 24px;
        --mdc-icon-size: 24px;
      }
      .details {
        min-width: 0;
        container-type: inline-size;
      }
      .short {
        display: none;
      }
      @container (max-width: 100px) {
        .full {
          display: none;
        }
        .short {
          display: inline;
        }
      }
      .temperature {
        display: inline;
        color: var(--room-muted);
        font-size: 12px;
        line-height: 17px;
      }
      h3 {
        font-size: 15px;
        line-height: 20px;
        font-weight: 550;
      }
      .status {
        display: inline;
        color: var(--room-muted);
        font-size: 12px;
        line-height: 17px;
        overflow-wrap: anywhere;
      }
      .unavailable {
        display: inline;
        font-size: 10px;
      }
      .meta {
        color: var(--room-muted);
        line-height: 17px;
      }
      .chevron {
        width: 20px;
        height: 20px;
        --mdc-icon-size: 20px;
      }
      @media (max-width: 340px) {
        .room {
          grid-template-columns: 40px minmax(0, 1fr) 20px;
          gap: 8px;
        }
        .icon-box {
          width: 40px;
        }
      }
    `,
  ];
  setConfig(value: unknown) {
    this.config = roomConfig(value);
  }
  protected entityIds(hass: HomeAssistant | undefined = this.hass) {
    const temperature = this.config?.temperature;
    const lights = roomEntities(
      hass,
      this.config?.lights ?? [],
      this.config?.area,
      'light',
    );
    return temperature ? [temperature, ...lights] : lights;
  }
  getGridOptions() {
    return { columns: 6, min_columns: 6, rows: 'auto' };
  }
  private navigate(event: MouseEvent) {
    const path = this.config?.navigation_path;
    if (
      !path ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    window.history.pushState(null, '', path);
    window.dispatchEvent(
      new CustomEvent('location-changed', { detail: { replace: false } }),
    );
  }
  protected render() {
    if (!this.config) return nothing;
    const c = this.config;
    const lights = roomEntities(this.hass, c.lights ?? [], c.area, 'light');
    const summary = roomLights(this.hass, lights);
    const text = this.strings;
    const statusLabel = [
      summary.on
        ? text.lightGroupsOn(summary.on)
        : summary.unavailable
          ? ''
          : text.lightingOff,
      summary.unavailable ? text.unavailableShort(summary.unavailable) : '',
    ]
      .filter(Boolean)
      .join(' · ');
    const tone =
      c.icon_tone ??
      iconTones[c.icon ?? ''] ??
      (summary.on ? 'teal' : 'neutral');
    const content = html` <div class="${`tone-${tone}`}">
        <span class="icon-box"
          ><ha-icon
            .icon=${c.icon ?? 'mdi:home-outline'}
            aria-hidden="true"
          ></ha-icon
        ></span>
      </div>
      <div class="details">
        <h3 class="name" title=${c.name}>${c.name}</h3>
        <div class="meta">
          ${
            lights.length
              ? html`<span class="status">
                  <span class="sr-only">${statusLabel}</span>
                  <span class="full" aria-hidden="true"
                    >${summary.on ? text.lightGroupsOn(summary.on) : summary.unavailable ? nothing : text.lightingOff}</span
                  >
                  <span class="short" aria-hidden="true"
                    >${summary.on ? `${summary.on} ${text.onLower}` : summary.unavailable ? nothing : text.off}</span
                  >
                  ${summary.unavailable ? html`<span class="unavailable" aria-hidden="true">${text.unavailableShort(summary.unavailable)}</span>` : nothing}
                </span>`
              : nothing
          }
          ${c.temperature ? html`${lights.length && statusLabel ? ' · ' : ''}<span class="temperature" aria-label=${text.temperature}>${sensorValue(this.hass, c.temperature, '')}</span>` : nothing}
        </div>
      </div>
      ${c.navigation_path ? html`<ha-icon class="chevron" .icon=${'mdi:chevron-right'} aria-hidden="true"></ha-icon>` : nothing}`;
    return html`<ha-card
      >${
        c.navigation_path
          ? html`<a
              class="room"
              href=${c.navigation_path}
              aria-label=${[c.name, lights.length ? statusLabel : '', c.temperature ? sensorValue(this.hass, c.temperature, '') : ''].filter(Boolean).join(', ')}
              @click=${this.navigate}
              >${content}</a
            >`
          : html`<div class="room">${content}</div>`
      }</ha-card
    >`;
  }
}
