// -----------------------------------------------------------------------------
// Local client of the Brel Home Hub (the Wi-Fi bridge of the Brel Home blinds).
//
// The hub speaks the "Motionblinds" JSON-over-UDP protocol on the home network
// (Home Assistant itself routes Brel Home through its Motionblinds support):
//   - requests go to the hub, UDP port 32100;
//   - answers and spontaneous reports come back on UDP port 32101;
//   - every command carries an AccessToken: the 16-character `token` the hub
//     hands out in GetDeviceListAck, encrypted (AES-128-ECB) with the 16
//     character key shown in the Brel Home app.
// No cloud is involved. The socket factory is injectable so the tests run
// against a fake hub, without any network.
// -----------------------------------------------------------------------------

import { createCipheriv } from 'node:crypto';
import dgram from 'node:dgram';
import { EventEmitter } from 'node:events';
import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'bridge' });

export const SEND_PORT = 32100;
export const RECEIVE_PORT = 32101;
export const MULTICAST_ADDRESS = '238.0.0.18';
export const HUB_DEVICE_TYPE = '02000001';
export const DEFAULT_BLIND_TYPE = '10000000';
const REQUEST_TIMEOUT_MS = 5000;

// Raw `operation` values of the protocol.
export const OPERATIONS = { CLOSE: 0, OPEN: 1, STOP: 2, STATUS: 5 };

/**
 * AccessToken of a command: the hub token encrypted with the app key.
 * @param {string} key 16 characters, from the Brel Home app
 * @param {string} token 16 characters, from GetDeviceListAck
 */
export function computeAccessToken(key, token) {
  if (typeof key !== 'string' || key.length !== 16) {
    throw new Error('The key must have 16 characters');
  }
  if (typeof token !== 'string' || token.length !== 16) {
    throw new Error('The hub token must have 16 characters');
  }
  const cipher = createCipheriv('aes-128-ecb', Buffer.from(key, 'utf8'), null);
  cipher.setAutoPadding(false);
  return Buffer.concat([cipher.update(token, 'utf8'), cipher.final()])
    .toString('hex')
    .toUpperCase();
}

const newMsgId = () => String(Date.now() * 1000 + Math.floor(Math.random() * 1000));

export class BrelHub extends EventEmitter {
  /**
   * @param {{host: string, key: string}} settings
   * @param {{createSocket?: Function, timeoutMs?: number}} [options]
   */
  constructor(
    { host, key },
    {
      createSocket = () => dgram.createSocket({ type: 'udp4', reuseAddr: true }),
      timeoutMs = REQUEST_TIMEOUT_MS,
    } = {},
  ) {
    super();
    this.host = host;
    this.key = key;
    this.timeoutMs = timeoutMs;
    this.createSocket = createSocket;
    this.socket = null;
    this.token = null;
    this.pending = new Map();
  }

  /** Open the receiving socket (idempotent). */
  async start() {
    if (this.socket) {
      return;
    }
    const socket = this.createSocket();
    socket.on('message', (data) => this.#onMessage(data));
    socket.on('error', (err) => logger.warn(`UDP socket error: ${err.message}`));
    await new Promise((resolve, reject) => {
      socket.once('error', reject);
      socket.bind(RECEIVE_PORT, () => {
        socket.removeListener('error', reject);
        resolve();
      });
    });
    try {
      // The hub may answer by multicast: best effort, unicast works without.
      socket.addMembership(MULTICAST_ADDRESS);
    } catch (err) {
      logger.debug(`Multicast membership unavailable: ${err.message}`);
    }
    this.socket = socket;
  }

  stop() {
    for (const { reject, timer } of this.pending.values()) {
      clearTimeout(timer);
      reject(new Error('Hub connection closed'));
    }
    this.pending.clear();
    const { socket } = this;
    this.socket = null;
    this.token = null;
    try {
      socket?.close();
    } catch (err) {
      logger.debug(`Closing the socket failed: ${err.message}`);
    }
  }

  #onMessage(data) {
    let message;
    try {
      message = JSON.parse(data.toString('utf8'));
    } catch {
      return;
    }
    if (message.token) {
      this.token = message.token;
    }
    const pending = this.pending.get(message.msgID);
    if (pending) {
      clearTimeout(pending.timer);
      this.pending.delete(message.msgID);
      pending.resolve(message);
      return;
    }
    if (message.msgType === 'Report' || message.msgType === 'Heartbeat') {
      this.emit(message.msgType === 'Report' ? 'report' : 'heartbeat', message);
    }
  }

  /** Send a message and resolve with the hub's answer (same msgID). */
  async request(message) {
    await this.start();
    const msgID = newMsgId();
    const payload = Buffer.from(JSON.stringify({ ...message, msgID }));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(msgID);
        reject(new Error(`The hub at ${this.host} did not answer`));
      }, this.timeoutMs);
      this.pending.set(msgID, { resolve, reject, timer });
      this.socket.send(payload, SEND_PORT, this.host, (err) => {
        if (err) {
          clearTimeout(timer);
          this.pending.delete(msgID);
          reject(err);
        }
      });
    });
  }

  /** The hub's own mac, its token and every device it drives. */
  async getDeviceList() {
    const answer = await this.request({ msgType: 'GetDeviceList' });
    if (answer.msgType !== 'GetDeviceListAck') {
      throw new Error(`Unexpected answer: ${answer.msgType}`);
    }
    this.token = answer.token;
    return answer.data.filter((device) => device.deviceType !== HUB_DEVICE_TYPE);
  }

  async #authenticated(message) {
    if (!this.token) {
      await this.getDeviceList();
    }
    const answer = await this.request({
      ...message,
      AccessToken: computeAccessToken(this.key, this.token),
    });
    if (answer.msgType === 'GenericAck' || answer.actionResult) {
      throw new Error(`The hub refused the command: ${answer.actionResult ?? 'error'}`);
    }
    return answer;
  }

  /** Current state of one blind (position, angle, battery, signal...). */
  async readDevice(mac, deviceType = DEFAULT_BLIND_TYPE) {
    const answer = await this.#authenticated({ msgType: 'ReadDevice', mac, deviceType });
    return answer.data;
  }

  /** Command a blind: `{ operation }` or `{ targetPosition }`. */
  async writeDevice(mac, data, deviceType = DEFAULT_BLIND_TYPE) {
    const answer = await this.#authenticated({ msgType: 'WriteDevice', mac, deviceType, data });
    return answer.data;
  }
}
