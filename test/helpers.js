// Test helpers: a fake Brel Home Hub that speaks the UDP protocol in memory.
import { EventEmitter } from 'node:events';
import { BrelHub, computeAccessToken } from '../src/bridge.js';

export const KEY = '0123456789ABCDEF';
export const TOKEN = 'TOKEN0123456789A';
export const BLIND_A = '000000000001abcd';
export const BLIND_B = '000000000001ef01';

/**
 * A fake dgram socket playing the hub: `blinds` maps a mac to its raw reading.
 * `writes` records the WriteDevice requests it accepted.
 */
export function createFakeSocket(blinds) {
  const socket = new EventEmitter();
  socket.writes = [];
  socket.sent = [];
  socket.bind = (port, cb) => cb();
  socket.addMembership = () => {};
  socket.close = () => {};
  socket.send = (payload, port, host, cb) => {
    const request = JSON.parse(payload.toString());
    socket.sent.push({ request, port, host });
    cb(null);
    let answer;
    if (request.msgType === 'GetDeviceList') {
      answer = {
        msgType: 'GetDeviceListAck',
        mac: '000000000001',
        deviceType: '02000001',
        token: TOKEN,
        data: [
          { mac: '000000000001', deviceType: '02000001' },
          ...Object.keys(blinds).map((mac) => ({ mac, deviceType: '10000000' })),
        ],
      };
    } else if (request.AccessToken !== computeAccessToken(KEY, TOKEN)) {
      answer = { msgType: 'GenericAck', actionResult: 'AccessToken error' };
    } else if (request.msgType === 'ReadDevice') {
      answer = { msgType: 'ReadDeviceAck', mac: request.mac, data: { ...blinds[request.mac] } };
    } else if (request.msgType === 'WriteDevice') {
      socket.writes.push(request);
      const { targetPosition, operation } = request.data;
      const current = blinds[request.mac];
      if (targetPosition !== undefined) current.currentPosition = targetPosition;
      if (operation === 0) current.currentPosition = 100;
      if (operation === 1) current.currentPosition = 0;
      answer = { msgType: 'WriteDeviceAck', mac: request.mac, data: { ...current } };
    }
    if (answer) {
      setImmediate(() =>
        socket.emit('message', Buffer.from(JSON.stringify({ ...answer, msgID: request.msgID }))),
      );
    }
  };
  return socket;
}

export function createFakeHub(blinds) {
  const socket = createFakeSocket(blinds);
  const hub = new BrelHub({ host: '192.168.1.50', key: KEY }, { createSocket: () => socket });
  return { hub, socket };
}

export const BATTERY_READING = {
  currentPosition: 100,
  voltageMode: 1,
  batteryLevel: 1230,
  RSSI: -70,
};
export const MAINS_READING = { currentPosition: 0, voltageMode: 0, batteryLevel: 0, RSSI: -60 };
