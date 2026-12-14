import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults, with an empty hub, when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), { ...DEFAULT_CONFIG, bridge_host: '', bridge_key: '' });
});

test('normalizeConfig trims the hub settings and coerces the numbers of a form', () => {
  const config = normalizeConfig({
    bridge_host: ' 192.168.1.50 ',
    bridge_key: ' 0123456789ABCDEF ',
    poll_frequency: '600',
    battery_low_threshold: '15',
  });
  assert.equal(config.bridge_host, '192.168.1.50');
  assert.equal(config.bridge_key, '0123456789ABCDEF');
  assert.equal(config.poll_frequency, 600);
  assert.equal(config.battery_low_threshold, 15);
});

test('normalizeConfig falls back to the default for a missing numeric field', () => {
  const config = normalizeConfig({ bridge_host: '1.2.3.4' });
  assert.equal(config.poll_frequency, DEFAULT_CONFIG.poll_frequency);
  assert.equal(config.battery_low_threshold, DEFAULT_CONFIG.battery_low_threshold);
});
