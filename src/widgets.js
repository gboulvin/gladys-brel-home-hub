// -----------------------------------------------------------------------------
// Dashboard widget: the blinds at a glance, with open / close / stop shortcuts.
//
// The content is declarative (the core renders it with its theme and
// translations). The position tiles are device-bound: LIVE, they follow the
// published states. Only the computed rows and the buttons are served from the
// core cache, until the TTL or a nudge (see refreshWidgets).
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { ALL_COMMANDS, commandAll, isConfigured, knownBlinds } from './devices/index.js';
import { DEVICE_TYPE, FEATURE } from './devices/blind.js';

const logger = createLogger({ name: 'widgets' });

export const BLINDS_OVERVIEW_WIDGET = 'blinds_overview';

// The core caps the number of components of a content.
const MAX_TILES = 8;

const MESSAGES = {
  open: {
    en: 'Opening the blinds',
    fr: 'Ouverture des stores',
    de: 'Rollläden werden geöffnet',
    es: 'Abriendo las persianas',
  },
  close: {
    en: 'Closing the blinds',
    fr: 'Fermeture des stores',
    de: 'Rollläden werden geschlossen',
    es: 'Cerrando las persianas',
  },
  stop: {
    en: 'Blinds stopped',
    fr: 'Stores arrêtés',
    de: 'Rollläden gestoppt',
    es: 'Persianas detenidas',
  },
};

const BUTTONS = [
  {
    command: 'open',
    icon: 'arrow-up',
    style: 'primary',
    label: { en: 'Open all', fr: 'Tout ouvrir', de: 'Alle öffnen', es: 'Abrir todas' },
  },
  {
    command: 'close',
    icon: 'arrow-down',
    style: 'secondary',
    label: { en: 'Close all', fr: 'Tout fermer', de: 'Alle schließen', es: 'Cerrar todas' },
  },
  {
    command: 'stop',
    icon: 'square',
    style: 'secondary',
    label: { en: 'Stop all', fr: 'Tout arrêter', de: 'Alle stoppen', es: 'Detener todas' },
  },
];

export const WIDGETS = {
  [BLINDS_OVERVIEW_WIDGET]: {
    async get(gladys, { config }) {
      logger.debug(`onWidgetGet <- ${BLINDS_OVERVIEW_WIDGET}`);
      const blinds = knownBlinds();
      const configured = isConfigured(config);
      const status = !configured
        ? {
            value: {
              en: 'Not configured',
              fr: 'Non configuré',
              de: 'Nicht konfiguriert',
              es: 'Sin configurar',
            },
            color: WIDGET_COLORS.WARNING,
          }
        : {
            value: String(blinds.length),
            color: blinds.length > 0 ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.NEUTRAL,
          };
      return {
        ttl_seconds: 300,
        components: [
          ...blinds.slice(0, MAX_TILES).map(({ mac, name }) => ({
            type: 'value',
            label: name,
            icon: 'sun',
            device_feature: gladys.externalIds(DEVICE_TYPE, mac).feature(FEATURE.POSITION),
          })),
          {
            type: 'status',
            items: [
              {
                label: {
                  en: 'Blinds found',
                  fr: 'Stores trouvés',
                  de: 'Gefundene Rollläden',
                  es: 'Persianas encontradas',
                },
                icon: 'wifi',
                ...status,
              },
            ],
          },
          ...BUTTONS.map(({ command, icon, style, label }) => ({
            type: 'button',
            label,
            icon,
            style,
            action: { key: command, params: {} },
          })),
        ],
      };
    },

    // Resolve a toast; throwing acks the action as failed.
    async action(gladys, { actionKey, config }) {
      logger.info(`onWidgetAction <- ${BLINDS_OVERVIEW_WIDGET}.${actionKey}`);
      if (!ALL_COMMANDS.includes(actionKey)) {
        throw new Error(`Unknown widget action: ${actionKey}`);
      }
      await commandAll(gladys, config, actionKey);
      return MESSAGES[actionKey];
    },
  },
};

/**
 * Freshness nudge: ask the core to re-pull every widget NOW instead of
 * waiting for the content TTL. Fire-and-forget, rate-limited core-side.
 */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
