// Redis does two jobs here: a short-lived cache of search results, and the list ticket-worker
// reads. It is optional. If Redis is away, search still works and the miss is logged.
import { createClient } from 'redis';
import { errorText } from './logic.js';

export function connectCache({ redisUrl, log }) {
  const client = createClient({
    url: redisUrl,
    // Without this, commands wait in memory while Redis is away and every request hangs.
    disableOfflineQueue: true,
    socket: { connectTimeout: 3000, reconnectStrategy: (retries) => Math.min(200 * (retries + 1), 2000) },
  });
  let lastError = '';
  client.on('error', (err) => {
    const text = errorText(err);
    if (text === lastError) return; // one line per kind of failure, not one per retry
    lastError = text;
    log.warn({ err: text }, 'redis is not reachable; carrying on without it');
  });
  client.on('ready', () => {
    lastError = '';
    log.info('redis ready');
  });
  client.connect().catch(() => {}); // the "error" event above has already said why

  async function attempt(what, run, fallback) {
    if (!client.isReady) return fallback;
    try {
      return await run();
    } catch (err) {
      log.warn({ err: errorText(err) }, `redis ${what} failed`);
      return fallback;
    }
  }

  return {
    isReady: () => client.isReady,
    async getJson(key) {
      const text = await attempt('get', () => client.get(key), null);
      return text ? JSON.parse(text) : null;
    },
    async setJson(key, value, ttlSeconds) {
      if (ttlSeconds === 0) return; // CACHE_TTL_SECONDS=0 switches the cache off
      await attempt('set', () => client.setEx(key, ttlSeconds, JSON.stringify(value)), null);
    },
    async forget(key) {
      await attempt('del', () => client.del(key), null);
    },
    // Returns true only when the job is really on the list.
    async push(list, job) {
      return attempt('push', async () => (await client.lPush(list, JSON.stringify(job))) > 0, false);
    },
    close() {
      client.destroy();
    },
  };
}
