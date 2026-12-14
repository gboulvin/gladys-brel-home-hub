import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { resetState, setHub, syncDevices } from '../src/devices/index.js';
import { BLINDS_OVERVIEW_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { BATTERY_READING, BLIND_A, BLIND_B, KEY, MAINS_READING, createFakeHub } from './helpers.js';

const config = normalizeConfig({ bridge_host: '192.168.1.50', bridge_key: KEY });
const widget = WIDGETS[BLINDS_OVERVIEW_WIDGET];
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

const getContent = (cfg = config) =>
  widget.get(gladys, { settings: {}, language: 'en', units: 'metric', config: cfg });

test('the content is valid, before and after the blinds are known', async () => {
  assert.deepEqual(validateWidgetContent(await getContent()), []);
  await syncDevices(gladys, config);
  assert.deepEqual(validateWidgetContent(await getContent()), []);
});

test('an unconfigured integration says so', async () => {
  const content = await getContent(normalizeConfig());
  const status = content.components.find((c) => c.type === 'status');
  assert.equal(status.items[0].color, 'warning');
});

test('each known blind gets a live tile on a feature Gladys publishes', async () => {
  const devices = await syncDevices(gladys, config);
  const featureIds = new Set(devices.flatMap((d) => d.features.map((f) => f.external_id)));
  const tiles = (await getContent()).components.filter((c) => c.device_feature);
  assert.equal(tiles.length, 2);
  for (const tile of tiles) {
    assert.ok(featureIds.has(tile.device_feature));
  }
});

test('the buttons command every blind', async () => {
  const buttons = (await getContent()).components.filter((c) => c.type === 'button');
  assert.deepEqual(
    buttons.map((b) => b.action.key),
    ['open', 'close', 'stop'],
  );
  const toast = await widget.action(gladys, {
    actionKey: 'close',
    params: {},
    settings: {},
    config,
  });
  assert.equal(toast.en, 'Closing the blinds');
  assert.equal(socket.writes.length, 2);
  assert.ok(socket.writes.every((w) => w.data.operation === 0));
});

test('an unknown widget action fails', async () => {
  await assert.rejects(widget.action(gladys, { actionKey: 'nope', params: {}, config }), /Unknown/);
});

test('refreshWidgets nudges every widget', () => {
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, ['blinds_overview']);
});
