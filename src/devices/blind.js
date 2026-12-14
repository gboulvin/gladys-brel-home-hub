// -----------------------------------------------------------------------------
// Device type: BLIND (a Brel motorised blind, shutter, curtain...).
//
// Pure helpers: the discovery payload of one blind, and the conversion between
// the hub's raw values and Gladys' states. No I/O here, see index.js.
//
// Conventions:
//   - the hub reports a position 0 = fully OPEN .. 100 = fully CLOSED; Gladys
//     shows 100 = fully open (like Home Assistant), so the position is mirrored;
//   - the curtain `state` feature is the command (1 open, 0 close, -1 stop) and
//     the resting state derived from the position: the hub does not report
//     whether the motor is currently running.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { DEFAULT_BLIND_TYPE, OPERATIONS } from '../bridge.js';

export const DEVICE_TYPE = 'blind';

export const FEATURE = {
  STATE: 'state',
  POSITION: 'position',
  BATTERY: 'battery',
  SIGNAL: 'signal',
};

export const STATE = { CLOSE: 0, OPEN: 1, STOP: -1 };

// DC motors report their battery as a voltage (x100); this pack is empty at
// 10 V and full at 12.6 V, so the percentage is an estimate.
const BATTERY_EMPTY_V = 10;
const BATTERY_FULL_V = 12.6;
// Motor power supply: 0 = AC (mains), 1 = DC (battery).
const DC_MOTOR = 1;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** Gladys position (100 = open) from the hub's one (0 = open). */
export const toGladysPosition = (raw) => 100 - clamp(Number(raw), 0, 100);

/** The hub's target position from Gladys' one. */
export const toHubPosition = (position) => 100 - clamp(Math.round(Number(position)), 0, 100);

export function batteryPercent(rawLevel) {
  const volts = Number(rawLevel) / 100;
  return clamp(
    Math.round(((volts - BATTERY_EMPTY_V) / (BATTERY_FULL_V - BATTERY_EMPTY_V)) * 100),
    0,
    100,
  );
}

/** RSSI in dBm (-100 poor .. -50 excellent) as a 0..100 quality. */
export const signalQuality = (rssi) => clamp(Math.round(2 * (Number(rssi) + 100)), 0, 100);

/** Mac address of a blind, from its device external_id. */
export const macOf = (externalId) => externalId.split(':').pop();

/** Raw hub operation for a value of the `state` feature, or undefined. */
export function operationForState(value) {
  return {
    [STATE.OPEN]: OPERATIONS.OPEN,
    [STATE.CLOSE]: OPERATIONS.CLOSE,
    [STATE.STOP]: OPERATIONS.STOP,
  }[value];
}

/**
 * Discovery payload of one blind.
 * @param {{mac: string, deviceType?: string, hasBattery?: boolean}} info
 */
export function buildDevice(gladys, { mac, deviceType = DEFAULT_BLIND_TYPE, hasBattery = false }) {
  const ids = gladys.externalIds(DEVICE_TYPE, mac);
  const features = [
    {
      name: 'Blind state',
      external_id: ids.feature(FEATURE.STATE),
      category: DEVICE_FEATURE_CATEGORIES.CURTAIN,
      type: DEVICE_FEATURE_TYPES.CURTAIN.STATE,
      min: -1,
      max: 1,
      read_only: false,
      has_feedback: true,
      keep_history: true,
    },
    {
      name: 'Blind position',
      external_id: ids.feature(FEATURE.POSITION),
      category: DEVICE_FEATURE_CATEGORIES.CURTAIN,
      type: DEVICE_FEATURE_TYPES.CURTAIN.POSITION,
      unit: DEVICE_FEATURE_UNITS.PERCENT,
      min: 0,
      max: 100,
      read_only: false,
      has_feedback: true,
      keep_history: true,
    },
    {
      name: 'Signal quality',
      external_id: ids.feature(FEATURE.SIGNAL),
      category: DEVICE_FEATURE_CATEGORIES.SIGNAL,
      type: DEVICE_FEATURE_TYPES.SIGNAL.QUALITY,
      unit: DEVICE_FEATURE_UNITS.PERCENT,
      min: 0,
      max: 100,
      read_only: true,
      has_feedback: false,
      keep_history: false,
    },
  ];
  if (hasBattery) {
    features.push({
      name: 'Battery',
      external_id: ids.feature(FEATURE.BATTERY),
      category: DEVICE_FEATURE_CATEGORIES.BATTERY,
      type: DEVICE_FEATURE_TYPES.BATTERY.INTEGER,
      unit: DEVICE_FEATURE_UNITS.PERCENT,
      min: 0,
      max: 100,
      read_only: true,
      has_feedback: false,
      keep_history: true,
    });
  }
  return {
    name: `Brel blind ${mac.slice(-4).toUpperCase()}`,
    external_id: ids.device,
    // The hub needs the device type in every request.
    params: [{ name: 'device_type', value: deviceType }],
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features,
  };
}

/** Whether a ReadDevice payload describes a battery powered blind. */
export const hasBattery = (reading) => Number(reading?.voltageMode) === DC_MOTOR;

/**
 * Convert a hub reading into the values to publish, keyed by feature key.
 * A key absent from the reading is absent from the result.
 */
export function readingToValues(reading) {
  const values = {};
  if (reading.currentPosition !== undefined) {
    const position = toGladysPosition(reading.currentPosition);
    values[FEATURE.POSITION] = position;
    // Resting state: fully open, fully closed, or stopped half way.
    values[FEATURE.STATE] =
      position === 100 ? STATE.OPEN : position === 0 ? STATE.CLOSE : STATE.STOP;
  }
  if (reading.RSSI !== undefined) {
    values[FEATURE.SIGNAL] = signalQuality(reading.RSSI);
  }
  if (hasBattery(reading) && reading.batteryLevel !== undefined) {
    values[FEATURE.BATTERY] = batteryPercent(reading.batteryLevel);
  }
  return values;
}
