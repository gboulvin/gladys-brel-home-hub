import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  FEATURE,
  STATE,
  batteryPercent,
  buildDevice,
  macOf,
  operationForState,
  readingToValues,
  signalQuality,
  toGladysPosition,
  toHubPosition,
} from '../src/devices/blind.js';
import { BATTERY_READING, BLIND_A, MAINS_READING } from './helpers.js';

test('the position is mirrored between the hub (0 = open) and Gladys (100 = open)', () => {
  assert.equal(toGladysPosition(0), 100);
  assert.equal(toGladysPosition(100), 0);
  assert.equal(toHubPosition(100), 0);
  assert.equal(toHubPosition(30), 70);
  assert.equal(toHubPosition(250), 0, 'clamped');
});

test('battery and signal are converted to percentages', () => {
  assert.equal(batteryPercent(1000), 0);
  assert.equal(batteryPercent(1260), 100);
  assert.equal(batteryPercent(1130), 50);
  assert.equal(signalQuality(-100), 0);
  assert.equal(signalQuality(-70), 60);
  assert.equal(signalQuality(-30), 100);
});

test('a state command maps to a hub operation', () => {
  assert.equal(operationForState(STATE.OPEN), 1);
  assert.equal(operationForState(STATE.CLOSE), 0);
  assert.equal(operationForState(STATE.STOP), 2);
  assert.equal(operationForState(7), undefined);
});

test('the external id carries the mac, and the mac comes back from it', () => {
  const gladys = createFakeGladys();
  const device = buildDevice(gladys, { mac: BLIND_A });
  assert.equal(macOf(device.external_id), BLIND_A);
});

test('a battery blind gets a battery feature, a mains one does not', () => {
  const gladys = createFakeGladys();
  const keys = (info) =>
    buildDevice(gladys, info).features.map((f) => f.external_id.split(':').pop());
  assert.ok(keys({ mac: BLIND_A, hasBattery: true }).includes(FEATURE.BATTERY));
  assert.ok(!keys({ mac: BLIND_A, hasBattery: false }).includes(FEATURE.BATTERY));
});

test('every feature carries the columns Gladys needs to create it', () => {
  const gladys = createFakeGladys();
  const device = buildDevice(gladys, { mac: BLIND_A, hasBattery: true });
  for (const feature of device.features) {
    assert.ok(feature.name, 'name');
    assert.ok(Number.isFinite(feature.min) && Number.isFinite(feature.max), 'min/max');
    assert.ok(feature.min <= feature.max);
    assert.equal(typeof feature.read_only, 'boolean');
    assert.equal(typeof feature.has_feedback, 'boolean');
  }
});

test('Gladys accepts the discovery payload', async () => {
  const gladys = createFakeGladys();
  await gladys.publishDiscoveredDevices([buildDevice(gladys, { mac: BLIND_A, hasBattery: true })]);
  assert.equal(gladys.fake.discoveredDevices.length, 1);
});

test('a reading becomes values, battery only for a battery blind', () => {
  assert.deepEqual(readingToValues(BATTERY_READING), {
    [FEATURE.POSITION]: 0,
    [FEATURE.STATE]: STATE.CLOSE,
    [FEATURE.SIGNAL]: 60,
    [FEATURE.BATTERY]: 88,
  });
  const mains = readingToValues(MAINS_READING);
  assert.equal(mains[FEATURE.POSITION], 100);
  assert.equal(mains[FEATURE.STATE], STATE.OPEN);
  assert.ok(!(FEATURE.BATTERY in mains));
  assert.equal(readingToValues({ currentPosition: 40 })[FEATURE.STATE], STATE.STOP);
});
