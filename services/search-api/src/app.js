// The HTTP routes. Everything they need is passed in, so this file knows nothing about how the
// store, the cache or the other services were set up.
import { randomBytes } from 'node:crypto';
import { hostname } from 'node:os';
import { TICKET_QUEUE } from './config.js';
import {
  departureUtc, formatIst, newBookingId, parseBooking, parseSearch, searchCacheKey, ticketJob, todayIst,
} from './logic.js';

const MINUTE_MS = 60_000;

export function registerRoutes(app, { config, store, cache, quoteFare, pay }) {
  const instance = hostname();

  // Shows which copy answered once there is more than one.
  app.addHook('onSend', async (request, reply) => {
    reply.header('x-served-by', instance);
  });

  // Health checks arrive every few seconds; only log them when something is wrong.
  app.get('/health', { logLevel: 'warn' }, async (request, reply) => {
    const database = config.databaseUrl ? ((await store.ping()) ? 'ok' : 'down') : 'not configured';
    const redis = cache ? (cache.isReady() ? 'ok' : 'down') : 'not configured';
    // Redis is optional, the database is not: without it nothing can be searched or booked.
    const healthy = database !== 'down';
    return reply.code(healthy ? 200 : 503).send({
      status: healthy ? 'ok' : 'unhealthy',
      service: 'search-api',
      version: config.version,
      instance,
      trips: store.name,
      bookings: store.bookingsIn,
      database,
      redis,
    });
  });

  app.get('/cities', async () => ({ cities: await store.listCities() }));

  async function priced(trip, date) {
    const departs = departureUtc(date, trip.departsIst);
    const arrives = new Date(departs.getTime() + trip.durationMin * MINUTE_MS);
    const classes = await Promise.all(trip.classes.map(async (seat) => {
      const quote = await quoteFare(trip, seat.class, date);
      return { class: seat.class, seatsLeft: seat.seatsLeft, fare: quote.fare, surge: quote.surge, fareSource: quote.source };
    }));
    return {
      id: trip.id,
      operator: trip.operator,
      mode: trip.mode,
      from: trip.from,
      to: trip.to,
      departsAt: departs.toISOString(),
      arrivesAt: arrives.toISOString(),
      departsIst: formatIst(departs),
      arrivesIst: formatIst(arrives),
      durationMin: trip.durationMin,
      classes,
    };
  }

  app.get('/search', async (request, reply) => {
    const parsed = parseSearch(request.query);
    if (parsed.error) return reply.code(400).send({ error: parsed.error });
    const { from, to, date } = parsed.value;
    const key = searchCacheKey(from, to, date);
    const hit = cache ? await cache.getJson(key) : null;
    if (hit) return { ...hit, cached: true };
    const trips = await store.findTrips(from, to, date);
    const body = { from, to, date, source: store.name, cached: false, trips: await Promise.all(trips.map((t) => priced(t, date))) };
    if (cache) await cache.setJson(key, body, config.cacheTtlSeconds);
    return body;
  });

  app.post('/bookings', async (request, reply) => {
    const parsed = parseBooking(request.body, todayIst());
    if (parsed.error) return reply.code(400).send({ error: parsed.error });
    const want = parsed.value;
    const trip = await store.getTrip(want.tripId, want.date);
    const seat = trip?.classes.find((c) => c.class === want.class);
    if (!seat) return reply.code(404).send({ error: `no trip ${want.tripId} with class ${want.class}` });

    const quote = await quoteFare(trip, want.class, want.date);
    const booking = {
      id: newBookingId(randomBytes(6)),
      ...want,
      fareTotal: quote.fare * want.seats,
      status: 'pending',
      paymentId: null,
      departsAt: departureUtc(want.date, trip.departsIst).toISOString(),
      createdAt: new Date().toISOString(),
    };
    // Seats first, money second: the pending booking holds the seats while the payment runs.
    if (!(await store.createBooking(booking))) {
      return reply.code(409).send({ error: 'not enough seats left', seatsLeft: seat.seatsLeft });
    }
    const payment = await pay(booking);
    if (payment.status === 'declined' || payment.status === 'error') {
      await store.finishBooking(booking.id, 'payment_failed', null);
      const code = payment.status === 'declined' ? 402 : 502;
      return reply.code(code).send({ error: `payment ${payment.status}: ${payment.reason}`, bookingId: booking.id });
    }
    const confirmed = await store.finishBooking(booking.id, 'confirmed', payment.paymentId);
    let ticket = 'not queued: REDIS_URL is not set';
    if (cache) {
      await cache.forget(searchCacheKey(trip.from, trip.to, want.date)); // seats left just changed
      const queued = await cache.push(TICKET_QUEUE, ticketJob(confirmed, trip));
      ticket = queued ? 'queued' : 'not queued: redis is down';
      if (!queued) request.log.error({ bookingId: confirmed.id }, 'booking confirmed but the ticket job was not queued');
    }
    request.log.info({ bookingId: confirmed.id, tripId: confirmed.tripId, seats: confirmed.seats, payment: payment.status }, 'booking confirmed');
    return reply.code(201).send({ ...confirmed, payment: payment.status, ticket });
  });

  app.get('/bookings', async () => store.listBookings(20));

  app.get('/bookings/:id', async (request, reply) => {
    const booking = await store.getBooking(String(request.params.id).toUpperCase());
    return booking ?? reply.code(404).send({ error: 'no such booking' });
  });
}
