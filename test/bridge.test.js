import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BrelHub, computeAccessToken, SEND_PORT } from '../src/bridge.js';
import { BATTERY_READING, BLIND_A, KEY, createFakeHub } from './helpers.js';

test('the access token is the hub token encrypted with the key (AES-128-ECB)', () => {
  const token = computeAccessToken(KEY, 'TOKEN0123456789A');
  assert.match(token, /^[0-9A-F]{32}$/);
  assert.equal(token, computeAccessToken(KEY, 'TOKEN0123456789A'), 'deterministic');
  assert.notEqual(token, computeAccessToken('FEDCBA9876543210', 'TOKEN0123456789A'));
});

test('the access token refuses a key or a token of the wrong length', () => {
  assert.throws(() => computeAccessToken('short', 'TOKEN0123456789A'), /16 characters/);
  assert.throws(() => computeAccessToken(KEY, 'short'), /16 characters/);
});

test('getDeviceList sends to the hub port and leaves the hub itself out', async () => {
  const { hub, socket } = createFakeHub({ [BLIND_A]: BATTERY_READING });
  const list = await hub.getDeviceList();
  assert.deepEqual(list, [{ mac: BLIND_A, deviceType: '10000000' }]);
  assert.equal(socket.sent[0].port, SEND_PORT);
  assert.equal(socket.sent[0].host, '192.168.1.50');
  hub.stop();
});

test('readDevice authenticates, fetching the token first when needed', async () => {
  const { hub, socket } = createFakeHub({ [BLIND_A]: BATTERY_READING });
  const reading = await hub.readDevice(BLIND_A);
  assert.equal(reading.currentPosition, 100);
  assert.deepEqual(
    socket.sent.map((s) => s.request.msgType),
    ['GetDeviceList', 'ReadDevice'],
  );
  hub.stop();
});

test('a wrong key is refused by the hub and surfaces as an error', async () => {
  const { hub } = createFakeHub({ [BLIND_A]: BATTERY_READING });
  hub.key = 'FEDCBA9876543210';
  await assert.rejects(hub.readDevice(BLIND_A), /refused/);
  hub.stop();
});

test('a silent hub ends in a timeout, not a hang', async () => {
  const { socket } = createFakeHub({});
  socket.send = (payload, port, host, cb) => cb(null);
  const hub = new BrelHub(
    { host: '10.0.0.1', key: KEY },
    { createSocket: () => socket, timeoutMs: 20 },
  );
  await assert.rejects(hub.getDeviceList(), /did not answer/);
  hub.stop();
});

test('spontaneous reports are emitted', async () => {
  const { hub, socket } = createFakeHub({});
  await hub.start();
  const received = new Promise((resolve) => hub.once('report', resolve));
  socket.emit(
    'message',
    Buffer.from(JSON.stringify({ msgType: 'Report', mac: BLIND_A, data: {} })),
  );
  assert.equal((await received).mac, BLIND_A);
  socket.emit('message', Buffer.from('not json'));
  hub.stop();
});
