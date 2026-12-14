// -----------------------------------------------------------------------------
// Scene actions: operations a scene author places in a scene. Each one is
// declared in the manifest `scene_actions` field and handled here, keyed by the
// same `key`; index.js registers them with `gladys.onSceneAction`.
//
// Scene TRIGGERS are fired by src/devices/index.js (applyReading).
//
// Throwing fails THIS action only. Never fire a scene event as a consequence
// of a received action: a scene bound to it would loop.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { commandAll, moveBlind } from './devices/index.js';
import { macOf } from './devices/blind.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  async set_position(gladys, { fields, config }) {
    const position = Number(fields.position);
    if (!Number.isFinite(position) || position < 0 || position > 100) {
      throw new Error('The position must be between 0 and 100');
    }
    logger.info(`Scene action set_position <- ${fields.device} = ${position}`);
    await moveBlind(gladys, config, macOf(fields.device), position);
    return { position };
  },

  async all_blinds(gladys, { fields, config }) {
    logger.info(`Scene action all_blinds <- ${fields.command}`);
    return { count: await commandAll(gladys, config, fields.command) };
  },
};
