// -----------------------------------------------------------------------------
// Blinds orchestration: the link between the hub (src/bridge.js), the blind
// helpers (./blind.js) and Gladys. Everything index.js, the scene actions and
// the widget need goes through here.
// -----------------------------------------------------------------------------

import { createLogger, DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { BrelHub, OPERATIONS, DEFAULT_BLIND_TYPE } from '../bridge.js';
import {
  DEVICE_TYPE,
  FEATURE,
  STATE,
  buildDevice,
  hasBattery,
  macOf,
  operationForState,
  readingToValues,
  toHubPosition,
} from './blind.js';

const logger = createLogger({ name: 'blinds' });

export const BLIND_MOVED_TRIGGER = 'blind_moved';
export const BATTERY_LOW_TRIGGER = 'battery_low';
// Every scene trigger key fired by this module: each one must be declared in
// the manifest `scene_triggers` field (see the tests).
export const SCENE_TRIGGER_KEYS = [BLIND_MOVED_TRIGGER, BATTERY_LOW_TRIGGER];

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 300 s interval does not slip to 360 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

// Module state: the hub connection, what we know of each blind, last readings.
let hub = null;
let hubKey = '';
const blinds = new Map(); // mac -> { mac, deviceType, hasBattery, name }
const lastValues = new Map(); // mac -> last published values
const lastReads = new Map(); // external_id -> timestamp of the last poll read

/** Forget everything (tests, and a change of hub). */
export function resetState() {
  hub?.stop();
  hub = null;
  hubKey = '';
  blinds.clear();
  lastValues.clear();
  lastReads.clear();
}

/** Inject a ready hub (tests). */
export function setHub(instance) {
  hub = instance;
  hubKey = null; // injected: never replaced by a config change
}

export const knownBlinds = () => [...blinds.values()];

export function isConfigured(config) {
  return config.bridge_host !== '' && config.bridge_key.length === 16;
}

/**
 * The hub client for the current config; a new one when host or key changed.
 */
export function getHub(config) {
  if (!isConfigured(config)) {
    throw new Error('Set the hub address and its 16-character key in the configuration.');
  }
  const signature = `${config.bridge_host}|${config.bridge_key}`;
  if (!hub || (hubKey !== null && hubKey !== signature)) {
    hub?.stop();
    hub = new BrelHub({ host: config.bridge_host, key: config.bridge_key });
    hubKey = signature;
  }
  return hub;
}

/**
 * Ask the hub for its blinds, read each one (to know whether it has a
 * battery) and publish them to Gladys. Idempotent: upsert by external_id.
 */
export async function syncDevices(gladys, config) {
  const list = await getHub(config).getDeviceList();
  const devices = [];
  for (const { mac, deviceType = DEFAULT_BLIND_TYPE } of list) {
    let reading;
    try {
      reading = await getHub(config).readDevice(mac, deviceType);
    } catch (err) {
      // A blind asleep still gets published, without its battery feature.
      logger.warn(`Could not read ${mac} during discovery: ${err.message}`);
    }
    const info = { mac, deviceType, hasBattery: hasBattery(reading) };
    const device = buildDevice(gladys, info);
    blinds.set(mac, { ...info, name: device.name });
    devices.push(device);
  }
  await gladys.publishDiscoveredDevices(devices);
  return devices;
}

const stateText = (position) => (position === 100 ? 'open' : position === 0 ? 'closed' : 'partial');

/**
 * Publish a reading of one blind and fire the scene triggers it implies.
 * Called by polls, hub reports and command acknowledgements.
 */
export async function applyReading(gladys, config, mac, reading) {
  const values = readingToValues(reading);
  const before = lastValues.get(mac) ?? {};
  const ids = gladys.externalIds(DEVICE_TYPE, mac);
  const states = Object.entries(values).map(([key, state]) => ({
    device_feature_external_id: ids.feature(key),
    state,
  }));
  if (states.length > 0) {
    await gladys.publishStates(states);
  }
  lastValues.set(mac, { ...before, ...values });

  const name = blinds.get(mac)?.name ?? mac;
  const position = values[FEATURE.POSITION];
  // A first reading is not a movement: only a change counts.
  if (
    position !== undefined &&
    before[FEATURE.POSITION] !== undefined &&
    position !== before[FEATURE.POSITION]
  ) {
    await gladys.publishSceneEvent(BLIND_MOVED_TRIGGER, {
      device: ids.device,
      position,
      state: stateText(position),
    });
  }
  const battery = values[FEATURE.BATTERY];
  const threshold = config.battery_low_threshold;
  if (
    battery !== undefined &&
    battery <= threshold &&
    (before[FEATURE.BATTERY] === undefined || before[FEATURE.BATTERY] > threshold)
  ) {
    logger.info(`${name}: battery low (${battery}%)`);
    await gladys.publishSceneEvent(BATTERY_LOW_TRIGGER, { device: ids.device, battery });
  }
}

/** Read one blind from the hub and publish it. */
export async function refreshBlind(gladys, config, mac, deviceType) {
  const reading = await getHub(config).readDevice(mac, deviceType ?? blinds.get(mac)?.deviceType);
  await applyReading(gladys, config, mac, reading);
}

/**
 * Create the `onPoll` dispatcher: read the blind at the refresh interval the
 * user chose (`poll_frequency`, in seconds). Gladys polls at most once a
 * minute, slower intervals are applied by skipping polls. Resolves `true`
 * when the blind was read; a failed read is retried at the next poll.
 */
export function createPoller() {
  return async function pollDevice(gladys, device, config) {
    const now = Date.now();
    const lastRead = lastReads.get(device.external_id);
    if (
      lastRead !== undefined &&
      now - lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
    ) {
      return false;
    }
    await refreshBlind(gladys, config, macOf(device.external_id));
    lastReads.set(device.external_id, now);
    return true;
  };
}

/** Handler of `onSetValue`: translate a command of the user to the hub. */
export async function setValue(gladys, config, { device, feature, value }) {
  const mac = macOf(device.external_id);
  const kind = feature.external_id.split(':').pop();
  let data;
  if (kind === FEATURE.STATE) {
    const operation = operationForState(value);
    if (operation === undefined) {
      throw new Error(`Unknown state command: ${value}`);
    }
    data = { operation };
  } else if (kind === FEATURE.POSITION) {
    data = { targetPosition: toHubPosition(value) };
  } else {
    throw new Error(`${feature.external_id} is read-only`);
  }
  const answer = await getHub(config).writeDevice(mac, data, blinds.get(mac)?.deviceType);
  // has_feedback: confirm with what the hub reports, never with the request.
  if (answer?.currentPosition !== undefined) {
    await applyReading(gladys, config, mac, answer);
  }
}

/** Open, close or stop one blind. */
export async function commandBlind(gladys, config, mac, data) {
  const answer = await getHub(config).writeDevice(mac, data, blinds.get(mac)?.deviceType);
  if (answer?.currentPosition !== undefined) {
    await applyReading(gladys, config, mac, answer);
  }
}

/** Move one blind to a Gladys position (100 = open). */
export const moveBlind = (gladys, config, mac, position) =>
  commandBlind(gladys, config, mac, { targetPosition: toHubPosition(position) });

const COMMANDS = {
  open: { operation: OPERATIONS.OPEN },
  close: { operation: OPERATIONS.CLOSE },
  stop: { operation: OPERATIONS.STOP },
};
export const ALL_COMMANDS = Object.keys(COMMANDS);

/**
 * Send one command to every known blind. Resolves the number of blinds that
 * accepted it; a blind that fails does not stop the others.
 */
export async function commandAll(gladys, config, command) {
  const data = COMMANDS[command];
  if (!data) {
    throw new Error(`Unknown command: ${command}`);
  }
  if (blinds.size === 0) {
    await syncDevices(gladys, config);
  }
  let done = 0;
  for (const { mac } of blinds.values()) {
    try {
      await commandBlind(gladys, config, mac, data);
      done += 1;
    } catch (err) {
      logger.warn(`${command} failed for ${mac}: ${err.message}`);
    }
  }
  return done;
}

/**
 * Real-time subscription: the hub reports a blind that moved (by remote, app
 * or schedule) without being asked. Returns the cleanup function.
 */
export function startPush(gladys, config) {
  if (!isConfigured(config)) {
    return () => {};
  }
  const connection = getHub(config);
  const onReport = (message) => {
    if (message.mac && message.data) {
      applyReading(gladys, config, message.mac, message.data).catch((err) =>
        logger.error('Report publication failed', err),
      );
    }
  };
  connection.on('report', onReport);
  connection.start().catch((err) => logger.warn(`Cannot listen to the hub: ${err.message}`));
  return () => connection.off('report', onReport);
}

export { STATE };
