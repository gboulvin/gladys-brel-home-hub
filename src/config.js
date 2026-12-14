// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user in Gladys from the
// `config_schema` of `gladys-assistant-integration.json`. This module only
// provides defaults and normalizes the received object, so the rest of the
// code never has to deal with `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  // Seconds between two reads of a blind. Gladys polls at most once a minute:
  // slower intervals are applied by skipping polls (see createPoller).
  poll_frequency: 300,
  // The `battery_low` scene trigger fires when a battery drops to this level.
  battery_low_threshold: 20,
};

/**
 * Merge the user config with the defaults.
 * `bridge_host` and `bridge_key` have no default: the user must fill them in.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    bridge_host: String(raw.bridge_host ?? '').trim(),
    bridge_key: String(raw.bridge_key ?? '').trim(),
    // Config may arrive as strings from a form.
    poll_frequency: Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency),
    battery_low_threshold: Number(
      raw.battery_low_threshold ?? DEFAULT_CONFIG.battery_low_threshold,
    ),
  };
}
