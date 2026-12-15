import { css, html, nothing } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { BaseCard } from '../ui/base-card';
import { lightingConfig } from '../ha/config';
import { available } from '../ha/entities';
import { roomEntities } from '../ha/flexible-devices';
import type { HomeAssistant, LightingConfig } from '../ha/types';
export class RoomLightingCard extends BaseCard<LightingConfig> {
  static readonly editorType = 'home-room-lighting-card' as const;
  static styles = [
    BaseCard.styles,
    css`
      .lights {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 8px;
      }
      .actions {
        display: flex;
        gap: 4px;
      }
      .actions .action {
        min-width: 44px;
        min-height: 44px;
      }
      @container (min-width: 600px) {
        .lights {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }
      section {
        container-type: inline-size;
      }
      .availability {
        color: var(--room-muted);
        font-size: var(--room-meta-size);
        margin-bottom: 8px;
      }
    `,
  ];
  setConfig(value: unknown) {
    this.config = lightingConfig(value);
  }
  private lightIds(hass = this.hass) {
    return roomEntities(
      hass,
      this.config?.lights.map((item) => item.entity) ?? [],
      this.config?.area,
      'light',
    );
  }
  protected entityIds(hass: HomeAssistant | undefined = this.hass) {
    return [
      ...this.lightIds(hass),
      ...roomEntities(hass, [], this.config?.area, 'switch'),
    ];
  }
  getCardSize() {
    return (this.config?.lights.length ?? 1) * 2 + 1;
  }
  private async all(on: boolean) {
    const ids = this.lightIds().filter((id) =>
      available(this.hass?.states[id]),
    );
    if (!ids.length || !this.hass) return;
    await this.perform(() =>
      this.hass!.callService('light', on ? 'turn_on' : 'turn_off', {
        entity_id: ids,
      }),
    );
  }
  protected render() {
    if (!this.config) return nothing;
    const ids = this.lightIds();
    const switches = roomEntities(this.hass, [], this.config.area, 'switch');
    const lights = ids.map(
      (entity) =>
        this.config?.lights.find((item) => item.entity === entity) ?? {
          entity,
        },
    );
    const unavailable = ids.filter(
      (id) => !available(this.hass?.states[id]),
    ).length;
    const disabled = this.busy || unavailable === ids.length;
    const anyOn = ids.some((id) => this.hass?.states[id]?.state === 'on');
    const text = this.strings;
    return html`<section aria-label=${this.config.title ?? text.lighting}>
      <div class="section-heading">
        <h3>${this.config.title ?? text.lighting}</h3>
        <div class="actions">
          <button
            class="action"
            ?disabled=${disabled}
            aria-label=${anyOn ? text.turnAllOff : text.turnAllOn}
            @click=${() => this.all(!anyOn)}
          >
            <ha-icon .icon=${'mdi:power'} aria-hidden="true"></ha-icon>
            ${anyOn ? text.allOff : text.allOn}
          </button>
        </div>
      </div>
      ${unavailable ? html`<p class="availability">${text.unavailableCount(unavailable)}</p>` : nothing}
      <div class="lights">
        ${repeat(
          lights,
          (item) => item.entity,
          (item) =>
            html`<home-light-control-card
              .hass=${this.hass}
              .cardConfig=${{ type: 'custom:home-light-control-card', theme: this.config?.theme, ...item, slider_live_update: item.slider_live_update ?? this.config?.slider_live_update }}
            ></home-light-control-card>`,
        )}
      </div>
      ${repeat(
        switches,
        (entity) => entity,
        (entity) =>
          html`<home-device-card
            .hass=${this.hass}
            .cardConfig=${{ type: 'custom:home-device-card', theme: this.config?.theme, entity }}
          ></home-device-card>`,
      )}
      ${this.errorMessage()}
    </section>`;
  }
}
