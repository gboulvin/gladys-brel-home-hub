import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SCENE_TRIGGER_KEYS, resetState, setHub, syncDevices } from '../src/devices/index.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { normalizeConfig } from '../src/config.js';
import { BATTERY_READING, BLIND_A, BLIND_B, KEY, MAINS_READING, createFakeHub } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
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

const declared = (list, key) => manifest[list].find((entry) => entry.key === key);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

test('set_position moves one blind and returns the declared output', async () => {
  await syncDevices(gladys, config);
  const outputs = await SCENE_ACTIONS.set_position(gladys, {
    fields: { device: gladys.externalIds('blind', BLIND_B).device, position: 25 },
    config,
  });
  assert.deepEqual(outputs, { position: 25 });
  assert.deepEqual(socket.writes.at(-1).data, { targetPosition: 75 });
  assert.deepEqual(Object.keys(outputs), keysOf(declared('scene_actions', 'set_position').outputs));
});

test('set_position refuses a position out of range', async () => {
  await assert.rejects(
    SCENE_ACTIONS.set_position(gladys, { fields: { device: 'x:y:z', position: 140 }, config }),
    /between 0 and 100/,
  );
});

test('all_blinds commands every blind and returns the count', async () => {
  const outputs = await SCENE_ACTIONS.all_blinds(gladys, { fields: { command: 'close' }, config });
  assert.deepEqual(outputs, { count: 2 });
  assert.ok(socket.writes.every((w) => w.data.operation === 0));
  assert.deepEqual(Object.keys(outputs), keysOf(declared('scene_actions', 'all_blinds').outputs));
});

test('the all_blinds command options are the commands the code accepts', () => {
  const options = declared('scene_actions', 'all_blinds').fields[0].options.map((o) => o.value);
  assert.deepEqual(options, ['open', 'close', 'stop']);
});

test('the data of every trigger only holds declared keys', async () => {
  await syncDevices(gladys, config);
  const apply = (await import('../src/devices/index.js')).applyReading;
  await apply(gladys, config, BLIND_A, { currentPosition: 0, voltageMode: 1, batteryLevel: 1250 });
  await apply(gladys, config, BLIND_A, { currentPosition: 50, voltageMode: 1, batteryLevel: 1010 });
  const keys = new Set(gladys.fake.sceneEvents.map((e) => e.key));
  assert.deepEqual([...keys].sort(), [...SCENE_TRIGGER_KEYS].sort(), 'both triggers fired');
  for (const event of gladys.fake.sceneEvents) {
    const trigger = declared('scene_triggers', event.key);
    const allowed = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
    for (const key of Object.keys(event.data)) {
      assert.ok(allowed.includes(key), `${event.key}: "${key}" would be dropped by the core`);
    }
  }
});
