import { css, html, nothing, svg } from 'lit';
import { editorLabel } from '../editor/strings';
import { available } from '../ha/entities';
import { metricValue } from '../ha/heat-pump';
import { heatPumpCircuitConfig } from '../ha/heat-pump-config';
import {
  circuitReadingFields,
  type CircuitReading,
  type HeatPumpCircuitConfig,
} from '../ha/types';
import { BaseCard } from '../ui/base-card';

const controllerReadings: readonly CircuitReading[] = [
  'outdoor_temperature',
  'return_temperature',
  'pump_speed',
  'supply_target',
];

export class HeatPumpCircuitCard extends BaseCard<HeatPumpCircuitConfig> {
  static readonly editorType = 'home-heat-pump-circuit-card' as const;
  static styles = [
    BaseCard.styles,
    css`
      :host {
        --cold-pipe: #007891;
        --warm-pipe: #a35306;
      }
      :host([data-theme='dark']) {
        --cold-pipe: #18bdd5;
        --warm-pipe: #ffa632;
      }
      ha-card {
        padding: 18px clamp(12px, 3%, 24px);
        border: 1px solid var(--room-border);
        border-radius: 22px;
      }
      header {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        margin-block-end: 10px;
      }
      header ha-icon {
        flex: none;
        --mdc-icon-size: 30px;
      }
      h2 {
        font-size: clamp(18px, 2vw, 25px);
      }
      header p,
      .scroll-hint {
        color: var(--room-muted);
      }
      .diagram {
        container-type: inline-size;
      }
      .diagram-scroll {
        overflow-x: auto;
        padding-block-end: 2px;
      }
      .diagram-scroll:focus-visible {
        outline: 2px solid var(--room-control);
        outline-offset: -2px;
      }
      .diagram-scroll svg {
        display: block;
        width: 100%;
        min-width: 700px;
      }
      .scroll-hint {
        display: none;
        margin-block-start: 4px;
        font-size: var(--room-meta-size);
        text-align: center;
      }
      @container (width < 700px) {
        .scroll-hint {
          display: block;
        }
      }
      .cold {
        color: var(--cold-pipe);
      }
      .warm {
        color: var(--warm-pipe);
      }
      .pipe {
        fill: none;
        stroke: currentColor;
        stroke-width: 7;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .schematic:not(.heating) .pipe {
        stroke: var(--room-muted);
      }
      .arrows {
        fill: currentColor;
      }
      .legend {
        fill: currentColor;
        text-anchor: middle;
        font-size: 21px;
        font-weight: 600;
      }
      .legend path {
        stroke: currentColor;
      }
      .symbol {
        fill: var(--room-surface);
        stroke: var(--room-text);
        stroke-width: 2.8;
      }
      .coil {
        fill: none;
        stroke: var(--room-text);
        stroke-width: 2.8;
      }
      .reading rect {
        fill: var(--room-secondary);
      }
      .reading text {
        fill: var(--room-text);
        font-size: 20px;
        font-weight: 600;
        text-anchor: middle;
        dominant-baseline: central;
      }
    `,
  ];

  setConfig(config: unknown) {
    this.config = heatPumpCircuitConfig(config);
  }

  protected entityIds(): string[] {
    const config = this.config;
    if (!config) return [];
    return [
      config.operating_entity,
      config.compressor,
      config.controller_online,
      config.outdoor_online,
      ...circuitReadingFields.map((key) => config[key]),
    ].filter((id): id is string => id !== undefined);
  }

  protected render() {
    const config = this.config;
    if (!config) return nothing;
    const { heatPump } = this.strings;
    const text = heatPump.circuit;
    const language = this.hass?.locale?.language;
    const states = this.hass?.states;
    const outdoorConnection = states?.[config.outdoor_online ?? '']?.state;
    const controllerConnection =
      states?.[config.controller_online ?? '']?.state;
    const operation = states?.[config.operating_entity];
    const mode =
      outdoorConnection !== 'off' && available(operation)
        ? operation.state
        : '';
    const heating =
      mode === 'heating' &&
      states?.[config.compressor ?? '']?.state === 'on' &&
      (!config.outdoor_online || outdoorConnection === 'on') &&
      (!config.controller_online || controllerConnection === 'on');

    const value = (key: CircuitReading) => {
      const entity = config[key];
      const connection = controllerReadings.includes(key)
        ? controllerConnection
        : outdoorConnection;
      return entity && connection !== 'off'
        ? metricValue(this.hass, { entity, format: 'number' })
        : '—';
    };
    const label = (key: CircuitReading) => editorLabel(key, language);
    const reading = (key: CircuitReading, x: number, y: number, width = 90) => {
      const display = value(key);
      return svg`<g class="reading" data-reading=${key} transform="translate(${x} ${y})">
        <title>${label(key)}: ${display === '—' ? heatPump.unavailable : display}</title>
        <rect x=${-width / 2} y="-18" width=${width} height="36" rx="18"></rect>
        <text>${key === 'supply_target' ? `${heatPump.target} ${display}` : display}</text>
      </g>`;
    };
    const coil = (
      x: number,
    ) => svg`<g class="coil" transform="translate(${x} 156)">
      <path d="M-21 0h14v90h-14z M7 0h14v90H7z"></path>
      ${Array.from({ length: 10 }, (_, index) => {
        const y = 9 + index * 8;
        return svg`<path d="M-20 ${y}h12m16 0h12"></path>`;
      })}
    </g>`;
    const summary = circuitReadingFields
      .filter(
        (key) =>
          key !== 'outdoor_temperature' &&
          (key !== 'supply_target' || config[key]),
      )
      .map((key) => {
        const display = value(key);
        return `${label(key)}: ${display === '—' ? heatPump.unavailable : display}.`;
      })
      .join(' ');

    return html`
      <ha-card>
        <header>
          <ha-icon
            .icon=${'mdi:heat-pump-outline'}
            aria-hidden="true"
          ></ha-icon>
          <div>
            <h2>${text.title}</h2>
            <p>
              ${mode ? (text.modes[mode] ?? mode) : heatPump.unavailable} ·
              ${heatPump.outside}
              ${
                value('outdoor_temperature') === '—'
                  ? heatPump.unavailable
                  : value('outdoor_temperature')
              }
            </p>
          </div>
        </header>
        <div class="diagram">
          <div
            class="diagram-scroll"
            role="region"
            aria-label=${text.title}
            tabindex="0"
          >
            <svg
              class="schematic ${heating ? 'heating' : ''}"
              viewBox="0 0 900 410"
              role="img"
              aria-labelledby="circuit-title"
              aria-describedby="circuit-readings"
            >
              <title id="circuit-title">${text.title}</title>
              <desc id="circuit-readings">${summary}</desc>
              <g aria-hidden="true">
                <g class="legend cold">
                  <path d="M18 29H213 M409 29H565"></path>
                  <text x="311" y="36">${text.refrigerant}</text>
                </g>
                <g class="legend warm">
                  <path d="M603 29H639 M847 29H885"></path>
                  <text x="743" y="36">${text.water}</text>
                </g>

                <path
                  class="pipe cold"
                  d="M414 91H103Q79 91 79 117V319Q79 343 103 343H548"
                ></path>
                <path
                  class="pipe warm"
                  d="M414 91H578Q605 91 605 118V315Q605 343 578 343H548"
                ></path>
                <path
                  class="pipe cold"
                  d="M335 288H529Q554 288 554 314V341"
                ></path>
                <path
                  class="pipe warm"
                  d="M335 288H125Q100 288 100 314V367Q100 392 125 392H529Q554 392 554 367V341"
                ></path>
                <path
                  class="pipe cold"
                  d="M882 91H651Q625 91 625 117V199"
                ></path>
                <path
                  class="pipe warm"
                  d="M625 199V317Q625 343 651 343H887"
                ></path>

                ${
                  heating
                    ? svg`
                  <path class="arrows cold" data-direction="heating" d="M70 118h18l-9 16z M132 334v18l16-9z M545 301h18l-9 16z M689 82v18l-16-9z"></path>
                  <path class="arrows warm" data-direction="heating" d="M561 82v18l-16-9z M91 309h18l-9 16z M661 334v18l16-9z"></path>
                `
                    : nothing
                }
                ${coil(79)} ${coil(615)}
                <g class="symbol">
                  <path d="M298 79v24l49-24v24z M376 79v24l49-24v24z"></path>
                  <circle cx="23" cy="148" r="15"></circle>
                  <path
                    d="M23 148q-7-10 3-10 M23 148q10-2 7 7 M23 148q-1 10-9 5"
                    fill="none"
                  ></path>
                  <circle cx="335" cy="288" r="18"></circle>
                  <path d="M319 288l27-9v18z"></path>
                  <path
                    d="M541 323a22 22 0 0 0-10 12m0 16a22 22 0 0 0 13 12m19-1a22 22 0 0 0 13-13m0-16a22 22 0 0 0-12-11"
                    fill="none"
                  ></path>
                  <circle cx="817" cy="91" r="17"></circle>
                  <path d="M803 91l24-8v16z"></path>
                  <circle cx="702" cy="174" r="15"></circle>
                  <path
                    d="M697 166q6 4 0 9t0 8m8-17q6 4 0 9t0 8"
                    fill="none"
                  ></path>
                  <circle cx="702" cy="224" r="15"></circle>
                  <path d="M702 224l-6-6" fill="none"></path>
                </g>

                ${reading('fan_speed', 29, 190, 58)}
                ${reading('evaporator_temperature', 139, 91)}
                ${reading('condenser_temperature', 494, 91)}
                ${reading('expansion_valve_two', 322, 128, 62)}
                ${reading('expansion_valve_one', 401, 128, 62)}
                ${reading('compressor_speed', 335, 248, 116)}
                ${reading('discharge_temperature', 159, 288)}
                ${reading('discharge_pressure', 247, 288, 84)}
                ${reading('suction_pressure', 418, 288, 84)}
                ${reading('suction_temperature', 505, 288)}
                ${reading('return_temperature', 746, 91)}
                ${reading('pump_speed', 817, 128, 64)}
                ${reading('water_flow', 798, 174, 145)}
                ${reading('water_pressure', 798, 224, 120)}
                ${config.supply_target ? reading('supply_target', 798, 303, 150) : nothing}
                ${reading('supply_temperature', 798, 343, 116)}
              </g>
            </svg>
          </div>
          <p class="scroll-hint" aria-hidden="true">← ${text.scroll} →</p>
        </div>
      </ha-card>
    `;
  }
}
