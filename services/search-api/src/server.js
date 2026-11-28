// Entry point: read the environment, connect what is configured, listen, and stop politely.
import { hostname } from 'node:os';
import Fastify from 'fastify';
import { registerRoutes } from './app.js';
import { connectCache } from './cache.js';
import { createFareClient, createPaymentClient } from './clients.js';
import { loadConfig } from './config.js';
import { errorText } from './logic.js';
import { createMemoryStore } from './store-memory.js';
import { createPostgresStore } from './store-postgres.js';

// Docker gives a container 10 seconds between SIGTERM and SIGKILL. Stay well inside that.
const SHUTDOWN_LIMIT_MS = 4500;

let config;
try {
  config = loadConfig();
} catch (err) {
  // The logger does not exist yet, so write the one line by hand in the same shape.
  console.log(JSON.stringify({ level: 60, time: Date.now(), service: 'search-api', msg: `bad configuration: ${err.message}` }));
  process.exit(1);
}

const app = Fastify({
  logger: { level: config.logLevel, base: { service: 'search-api', instance: hostname() } },
});
const log = app.log;

let store;
try {
  store = config.databaseUrl
    ? await createPostgresStore({ databaseUrl: config.databaseUrl, log })
    : createMemoryStore({ dataDir: config.dataDir });
} catch (err) {
  const what = config.databaseUrl ? 'cannot reach the database in DATABASE_URL' : `cannot write to DATA_DIR ${config.dataDir}`;
  log.fatal({ err: errorText(err) }, what);
  process.exit(1);
}
const cache = config.redisUrl ? connectCache({ redisUrl: config.redisUrl, log }) : null;

registerRoutes(app, {
  config,
  store,
  cache,
  quoteFare: createFareClient({ fareUrl: config.fareUrl, log }),
  pay: createPaymentClient({ paymentUrl: config.paymentUrl, log }),
});

let stopping = false;
async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  log.info({ signal }, 'signal received; finishing requests in flight');
  const giveUp = setTimeout(() => {
    log.error('requests did not finish in time; exiting anyway');
    process.exit(1);
  }, SHUTDOWN_LIMIT_MS);
  await app.close(); // stops accepting, waits for open requests, closes idle keep-alive sockets
  await store.close();
  if (cache) cache.close();
  clearTimeout(giveUp);
  log.info('stopped cleanly');
  process.exit(0);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

try {
  await app.listen({ host: config.host, port: config.port });
  log.info({
    version: config.version,
    trips: store.name,
    bookings: store.bookingsIn,
    redis: config.redisUrl ? 'configured' : 'not configured',
    fareService: config.fareUrl ?? 'not configured',
    payment: config.paymentUrl ?? 'not configured',
  }, 'search-api ready');
} catch (err) {
  log.fatal({ err: errorText(err) }, 'cannot listen');
  process.exit(1);
}
