// Every setting comes from the environment. There is no config file to copy into an image.
import { readFileSync } from 'node:fs';

// A seat is held this long while the user pays. After that an unpaid booking stops counting.
export const HOLD_MINUTES = 8;
export const TICKET_QUEUE = 'tickets:queue';

function wholeNumber(env, name, fallback) {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${name} must be a whole number, got "${raw}"`);
  }
  return value;
}

function baseUrl(env, name) {
  const raw = env[name];
  if (!raw) return null;
  if (!URL.canParse(raw) || !/^https?:$/.test(new URL(raw).protocol)) {
    throw new Error(`${name} must look like http://host:port, got "${raw}"`);
  }
  return raw;
}

// The password can stay out of DATABASE_URL and arrive as a file instead (a Compose or Swarm secret).
export function withPassword(databaseUrl, password) {
  const url = new URL(databaseUrl);
  url.password = password;
  return url.toString();
}

export function loadConfig(env = process.env, readFile = (path) => readFileSync(path, 'utf8')) {
  let databaseUrl = env.DATABASE_URL || null;
  if (databaseUrl && env.DATABASE_PASSWORD_FILE) {
    databaseUrl = withPassword(databaseUrl, readFile(env.DATABASE_PASSWORD_FILE).trim());
  }
  return {
    port: wholeNumber(env, 'PORT', 3000),
    host: env.HOST || '0.0.0.0',
    databaseUrl,
    redisUrl: env.REDIS_URL || null,
    fareUrl: baseUrl(env, 'FARE_URL'),
    paymentUrl: baseUrl(env, 'PAYMENT_URL'),
    dataDir: env.DATA_DIR || './data',
    cacheTtlSeconds: wholeNumber(env, 'CACHE_TTL_SECONDS', 30),
    logLevel: env.LOG_LEVEL || 'info',
    version: env.APP_VERSION || '0.1.0',
  };
}
