# Flexible Devices dashboard

Install [Flexible Devices v0.2](https://github.com/leonkielstra/ha-flexible-devices)
and this dashboard bundle. If you install this checkout manually, use
`npm ci` and `npm run build`, copy `dist/ha-custom-dash.js` into your
Home Assistant `www` directory, and update the Lovelace resource as described in
the [installation guide](project-reference.md#installation).

## Management view

Add **Flexible Devices** from the Lovelace card picker. It discovers all loaded
functional entities and the switch pool. The card has an optional title and
appearance setting. Use the **Functional devices** and **Hardware** buttons to
change perspective. **Free** in the summary counts unclaimed switches that are
ready to control. **Assigned and unavailable** counts functional devices whose
assigned switches cannot be controlled, including missing switches.

Administrators can assign a free switch or remove an assignment. The card
requests confirmation before replacing or removing a switch. It waits for the
backend before reporting success. If an assigned switch cannot turn off, the
backend keeps the assignment. To release it while preserving its state, use
**Settings → Devices & services → Flexible Devices → Configure**.

## Room cards

In the visual editor for **Room lighting**, **Room header**, and the Home
**Room** summary card, set **Home Assistant area** to the registered area.
Keep the existing configured lists of ordinary lights. Assigned functional
lights join the room controls and summaries. Assigned functional switches use
the existing device control in the room lighting card. An assigned unavailable
entity stays visible. Unassigned functional entities and physical pool switches
are omitted from these room controls.

Set the area once per relevant card. Reassigning hardware or moving a
functional entity to another registered area does not require dashboard
configuration changes. On dashboards without the integration, your existing
entity lists continue to work.

See the [example Lovelace YAML](../examples/flexible-devices.yaml) and the
[integration's manual acceptance test](https://github.com/leonkielstra/ha-flexible-devices/blob/main/docs/manual-validation.md).
