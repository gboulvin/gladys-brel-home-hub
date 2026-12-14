import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  BATTERY_LOW_TRIGGER,
  BLIND_MOVED_TRIGGER,
  applyReading,
  commandAll,
  createPoller,
  isConfigured,
  knownBlinds,
  resetState,
  setHub,
  setValue,
  startPush,
  syncDevices,
} from '../src/devices/index.js';
import { normalizeConfig } from '../src/config.js';
import { BATTERY_READING, BLIND_A, BLIND_B, KEY, MAINS_READING, createFakeHub } from './helpers.js';

const config = normalizeConfig({ bridge_host: '192.168.1.50', bridge_key: KEY });
let gladys;
let socket;

beforeEach(() => {
  resetState();
  gladys = createFakeGladys();
  const fake = createFakeHub({
    [BLIND_A]: { ...BATTERY_READING },
    [BLIND_B]: { ...MAINS_READING },
  });
  socket = fake.socket;
  setHub(fake.hub);
});

const featureId = (mac, key) => gladys.externalIds('blind', mac).feature(key);

test('an unconfigured integration is detected', () => {
  assert.equal(isConfigured(normalizeConfig()), false);
  assert.equal(
    isConfigured(normalizeConfig({ bridge_host: '1.2.3.4', bridge_key: 'short' })),
    false,
  );
  assert.equal(isConfigured(config), true);
});

test('syncDevices publishes one device per blind found, battery only where it exists', async () => {
  const devices = await syncDevices(gladys, config);
  assert.equal(devices.length, 2);
  assert.equal(gladys.fake.discoveredDevices.length, 2);
  const featureCount = (mac) =>
    devices.find((d) => d.external_id === gladys.externalIds('blind', mac).device).features.length;
  assert.equal(featureCount(BLIND_A), 4);
  assert.equal(featureCount(BLIND_B), 3);
  assert.equal(knownBlinds().length, 2);
});

test('the polled devices declare the minute Gladys polls at', async () => {
  const [device] = await syncDevices(gladys, config);
  assert.equal(device.should_poll, true);
  assert.equal(device.poll_frequency, DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
});

test('a blind that does not answer during discovery is still published', async () => {
  const original = socket.send;
  socket.send = (payload, port, host, cb) => {
    if (JSON.parse(payload).msgType === 'ReadDevice') return cb(null);
    return original(payload, port, host, cb);
  };
  resetState();
  const { hub } = createFakeHub({});
  hub.timeoutMs = 20;
  hub.createSocket = () => socket;
  setHub(hub);
  const devices = await syncDevices(gladys, config);
  assert.equal(devices.length, 2);
  assert.ok(devices.every((d) => d.features.length === 3));
});

test('a poll reads the blind and publishes its states', async () => {
  await syncDevices(gladys, config);
  const poll = createPoller();
  const device = { external_id: gladys.externalIds('blind', BLIND_B).device };
  assert.equal(await poll(gladys, device, config), true);
  assert.equal(gladys.fake.lastState(featureId(BLIND_B, 'position')), 100);
  assert.equal(gladys.fake.lastState(featureId(BLIND_B, 'state')), 1);
});

test('the poller reads at the refresh interval of the config', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  await syncDevices(gladys, config);
  const poll = createPoller();
  const device = { external_id: gladys.externalIds('blind', BLIND_B).device };
  const everyFiveMinutes = normalizeConfig({ ...config, poll_frequency: 300 });
  assert.equal(await poll(gladys, device, everyFiveMinutes), true);
  for (let minute = 1; minute < 5; minute += 1) {
    t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
    assert.equal(await poll(gladys, device, everyFiveMinutes), false, `skipped at ${minute} min`);
  }
  t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES - 50);
  assert.equal(await poll(gladys, device, everyFiveMinutes), true);
});

test('a position command is sent mirrored, and confirmed by the hub', async () => {
  await syncDevices(gladys, config);
  const device = { external_id: gladys.externalIds('blind', BLIND_B).device };
  await setValue(gladys, config, {
    device,
    feature: { external_id: featureId(BLIND_B, 'position') },
    value: 30,
  });
  assert.deepEqual(socket.writes.at(-1).data, { targetPosition: 70 });
  assert.equal(gladys.fake.lastState(featureId(BLIND_B, 'position')), 30);
});

test('a state command opens, closes or stops', async () => {
  await syncDevices(gladys, config);
  const device = { external_id: gladys.externalIds('blind', BLIND_A).device };
  const feature = { external_id: featureId(BLIND_A, 'state') };
  for (const [value, operation] of [
    [1, 1],
    [0, 0],
    [-1, 2],
  ]) {
    await setValue(gladys, config, { device, feature, value });
    assert.deepEqual(socket.writes.at(-1).data, { operation });
  }
  await assert.rejects(setValue(gladys, config, { device, feature, value: 9 }), /Unknown state/);
});

test('a read-only feature refuses a command', async () => {
  const device = { external_id: gladys.externalIds('blind', BLIND_A).device };
  await assert.rejects(
    setValue(gladys, config, {
      device,
      feature: { external_id: featureId(BLIND_A, 'battery') },
      value: 1,
    }),
    /read-only/,
  );
});

test('commandAll commands every blind and counts them', async () => {
  const count = await commandAll(gladys, config, 'open');
  assert.equal(count, 2, 'discovers the blinds first when none is known');
  assert.equal(socket.writes.length, 2);
  await assert.rejects(commandAll(gladys, config, 'explode'), /Unknown command/);
});

test('a movement fires blind_moved, but the first reading does not', async () => {
  await syncDevices(gladys, config);
  await applyReading(gladys, config, BLIND_B, { currentPosition: 100 });
  assert.equal(gladys.fake.sceneEvents.length, 0, 'first reading');
  await applyReading(gladys, config, BLIND_B, { currentPosition: 100 });
  assert.equal(gladys.fake.sceneEvents.length, 0, 'unchanged');
  await applyReading(gladys, config, BLIND_B, { currentPosition: 0 });
  assert.equal(gladys.fake.sceneEvents.length, 1);
  const [event] = gladys.fake.sceneEvents;
  assert.equal(event.key, BLIND_MOVED_TRIGGER);
  assert.deepEqual(event.data, {
    device: gladys.externalIds('blind', BLIND_B).device,
    position: 100,
    state: 'open',
  });
});

test('battery_low fires once when the battery falls to the threshold', async () => {
  await syncDevices(gladys, config);
  const reading = (level) => ({ voltageMode: 1, batteryLevel: level });
  await applyReading(gladys, config, BLIND_A, reading(1250));
  assert.equal(gladys.fake.sceneEvents.length, 0, 'healthy');
  await applyReading(gladys, config, BLIND_A, reading(1020));
  await applyReading(gladys, config, BLIND_A, reading(1010));
  const lows = gladys.fake.sceneEvents.filter((e) => e.key === BATTERY_LOW_TRIGGER);
  assert.equal(lows.length, 1, 'not repeated while it stays low');
  assert.equal(lows[0].data.battery, 8);
});

test('a report pushed by the hub is published', async () => {
  const stop = startPush(gladys, config);
  const hub = socket;
  await new Promise((resolve) => setImmediate(resolve));
  hub.emit(
    'message',
    Buffer.from(
      JSON.stringify({ msgType: 'Report', mac: BLIND_B, data: { currentPosition: 50, RSSI: -80 } }),
    ),
  );
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(gladys.fake.lastState(featureId(BLIND_B, 'position')), 50);
  stop();
});
