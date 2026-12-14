// -----------------------------------------------------------------------------
// Entry point of the Brel Home Hub integration.
//
// SDK wiring only: the handlers are registered BEFORE connect(); the work lives
// in src/ (hub client, blinds, scene actions, widget). The SDK reads the
// GLADYS_* environment variables itself: `new GladysIntegration()` is enough.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import {
  createPoller,
  getHub,
  isConfigured,
  resetState,
  setValue,
  startPush,
  syncDevices,
} from './src/devices/index.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();
let stopPush = () => {};

// --- Discovery: Gladys asks for the list of devices --------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> asking the hub for its blinds');
  await syncDevices(gladys, config);
});

// --- Command: the user acts on a controllable feature ------------------------
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  // A throw becomes a success:false acknowledgement.
  await setValue(gladys, config, { device, feature, value });
});

// --- Polling: Gladys asks to refresh a blind ---------------------------------
const pollDevice = createPoller();
gladys.onPoll(async (device) => {
  if (!isConfigured(config)) {
    return;
  }
  if (!(await pollDevice(gladys, device, config))) {
    logger.debug(`onPoll skipped (not due) for ${device.external_id}`);
  }
});

// --- Manifest action: button of the Configuration screen ---------------------
gladys.onAction('test_bridge', async () => {
  const blinds = await getHub(config).getDeviceList();
  return {
    en: `Hub reached: ${blinds.length} blind(s) found.`,
    fr: `Hub joint : ${blinds.length} store(s) trouvé(s).`,
    de: `Hub erreicht: ${blinds.length} Rollladen gefunden.`,
    es: `Hub alcanzado: ${blinds.length} persiana(s) encontrada(s).`,
  };
});

// --- Scene actions and dashboard widgets -------------------------------------
// Scene TRIGGERS need no handler: applyReading fires them with publishSceneEvent.
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config }));
}
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config }));
  gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
    widget.action(gladys, { actionKey, params, settings, config }),
  );
}

// (Re)connect to the hub with the current config: publish the blinds and
// listen to its reports.
async function initialize() {
  stopPush();
  stopPush = () => {};
  if (!isConfigured(config)) {
    await gladys.setConnectionStatus(false, {
      en: 'Enter the hub address and its key in the configuration.',
      fr: "Renseignez l'adresse du hub et sa clé dans la configuration.",
      de: 'Geben Sie die Adresse des Hubs und seinen Schlüssel in der Konfiguration ein.',
      es: 'Introduzca la dirección del hub y su clave en la configuración.',
    });
    return;
  }
  try {
    await syncDevices(gladys, config);
    stopPush = startPush(gladys, config);
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error('Cannot reach the hub', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'The hub does not answer: check its address and that it is on the same network.',
        fr: "Le hub ne répond pas : vérifiez son adresse et qu'il est sur le même réseau.",
        de: 'Der Hub antwortet nicht: Adresse und gleiches Netzwerk prüfen.',
        es: 'El hub no responde: compruebe su dirección y que está en la misma red.',
      })
      .catch(() => {});
  }
  refreshWidgets(gladys);
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  await initialize();
});

gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await initialize();
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
  }
});

gladys.on('disconnected', () => {
  stopPush();
  stopPush = () => {};
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
  stopPush();
  resetState();
});

logger.info(`Starting Brel Home Hub...`);
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
