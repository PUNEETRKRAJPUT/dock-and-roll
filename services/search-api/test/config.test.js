import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadConfig, withPassword } from '../src/config.js';

test('with an empty environment the service runs alone on port 3000', () => {
  const config = loadConfig({});
  assert.equal(config.port, 3000);
  assert.equal(config.host, '0.0.0.0');
  assert.equal(config.databaseUrl, null);
  assert.equal(config.redisUrl, null);
  assert.equal(config.fareUrl, null);
  assert.equal(config.paymentUrl, null);
  assert.equal(config.dataDir, './data');
  assert.equal(config.cacheTtlSeconds, 30);
});

test('values come from the environment', () => {
  const config = loadConfig({ PORT: '24200', HOST: '127.0.0.1', FARE_URL: 'http://fare-service:8081', CACHE_TTL_SECONDS: '0', APP_VERSION: '1.4.2' });
  assert.equal(config.port, 24200);
  assert.equal(config.host, '127.0.0.1');
  assert.equal(config.fareUrl, 'http://fare-service:8081');
  assert.equal(config.cacheTtlSeconds, 0);
  assert.equal(config.version, '1.4.2');
});

test('a bad value stops the service with a message that names the variable', () => {
  assert.throws(() => loadConfig({ PORT: 'three thousand' }), /PORT must be a whole number/);
  assert.throws(() => loadConfig({ PAYMENT_URL: 'payment-mock:4000' }), /PAYMENT_URL must look like/);
});

test('withPassword puts a password into a URL and escapes it', () => {
  assert.equal(withPassword('postgres://seatpakki@db:5432/seatpakki', 'pakki'), 'postgres://seatpakki:pakki@db:5432/seatpakki');
  assert.equal(withPassword('postgres://seatpakki:old@db:5432/seatpakki', 'p@ss/word'), 'postgres://seatpakki:p%40ss%2Fword@db:5432/seatpakki');
});

test('DATABASE_PASSWORD_FILE is read and trimmed', () => {
  const env = { DATABASE_URL: 'postgres://seatpakki@db:5432/seatpakki', DATABASE_PASSWORD_FILE: '/run/secrets/db_password' };
  const config = loadConfig(env, (path) => {
    assert.equal(path, '/run/secrets/db_password');
    return 'fixture-password\n';
  });
  assert.equal(config.databaseUrl, 'postgres://seatpakki:fixture-password@db:5432/seatpakki');
});
