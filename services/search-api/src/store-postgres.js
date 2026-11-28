// The store used when DATABASE_URL is set. The schema and seed are in services/db/init.sql.
import pg from 'pg';
import { HOLD_MINUTES } from './config.js';
import { errorText } from './logic.js';

// $HOLD is replaced by a parameter number: unpaid bookings stop holding seats after HOLD_MINUTES.
const HOLDS = `(b.status = 'confirmed'
  OR (b.status = 'pending' AND b.created_at > now() - $HOLD::int * interval '1 minute'))`;

const TRIP_ROWS = `
  SELECT t.id, r.from_city, r.to_city, o.name AS operator, o.mode, r.distance_km, r.duration_min,
         to_char(t.departs_ist, 'HH24:MI') AS departs_ist, s.class, s.total,
         (s.total - COALESCE((
            SELECT SUM(b.seats) FROM bookings b
            WHERE b.trip_id = t.id AND b.class = s.class AND b.travel_date = $1::date
              AND ${HOLDS.replace('$HOLD', '$2')}), 0))::int AS seats_left
  FROM trips t
  JOIN routes r ON r.id = t.route_id
  JOIN operators o ON o.id = r.operator_id
  JOIN seats s ON s.trip_id = t.id`;

const BOOKING_COLUMNS = `id, trip_id, class, to_char(travel_date, 'YYYY-MM-DD') AS travel_date, seats,
  passenger, phone, fare_total, status, payment_id, departs_at, created_at`;

// One row per trip and class comes back; fold them into one trip with a list of classes.
function foldTrips(rows) {
  const trips = new Map();
  for (const row of rows) {
    if (!trips.has(row.id)) {
      trips.set(row.id, {
        id: row.id,
        from: row.from_city,
        to: row.to_city,
        operator: row.operator,
        mode: row.mode,
        distanceKm: row.distance_km,
        durationMin: row.duration_min,
        departsIst: row.departs_ist,
        classes: [],
      });
    }
    trips.get(row.id).classes.push({ class: row.class, total: row.total, seatsLeft: row.seats_left });
  }
  return [...trips.values()];
}

function toBooking(row) {
  return {
    id: row.id,
    tripId: row.trip_id,
    class: row.class,
    date: row.travel_date,
    seats: row.seats,
    passenger: row.passenger,
    phone: row.phone,
    fareTotal: row.fare_total,
    status: row.status,
    paymentId: row.payment_id,
    departsAt: row.departs_at.toISOString(),
    createdAt: row.created_at.toISOString(),
  };
}

export async function createPostgresStore({ databaseUrl, log }) {
  const pool = new pg.Pool({ connectionString: databaseUrl, max: 5, connectionTimeoutMillis: 3000 });
  // An idle connection that drops must not take the whole process down with it.
  pool.on('error', (err) => log.warn({ err: errorText(err) }, 'postgres connection lost'));
  // Fail at start if the database is not there: a clear exit beats a server that cannot search.
  await pool.query('SELECT 1');

  return {
    name: 'postgres',
    bookingsIn: 'postgres',
    async ping() {
      try {
        await pool.query('SELECT 1');
        return true;
      } catch {
        return false;
      }
    },
    async listCities() {
      return (await pool.query('SELECT code, name, state FROM cities ORDER BY name')).rows;
    },
    async findTrips(from, to, date) {
      const sql = `${TRIP_ROWS} WHERE r.from_city = $3 AND r.to_city = $4 ORDER BY t.departs_ist, s.class`;
      return foldTrips((await pool.query(sql, [date, HOLD_MINUTES, from, to])).rows);
    },
    async getTrip(id, date) {
      const sql = `${TRIP_ROWS} WHERE t.id = $3 ORDER BY s.class`;
      return foldTrips((await pool.query(sql, [date, HOLD_MINUTES, id])).rows)[0] ?? null;
    },
    // The seats row is locked for the length of the transaction, so two bookings for the same
    // trip and class wait for each other and the last seat is sold once.
    async createBooking(b) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const seat = await client.query(
          'SELECT total FROM seats WHERE trip_id = $1 AND class = $2 FOR UPDATE',
          [b.tripId, b.class],
        );
        const taken = await client.query(
          `SELECT COALESCE(SUM(b.seats), 0)::int AS taken FROM bookings b
           WHERE b.trip_id = $1 AND b.class = $2 AND b.travel_date = $3::date
             AND ${HOLDS.replace('$HOLD', '$4')}`,
          [b.tripId, b.class, b.date, HOLD_MINUTES],
        );
        if (seat.rowCount === 0 || seat.rows[0].total - taken.rows[0].taken < b.seats) {
          await client.query('ROLLBACK');
          return false;
        }
        await client.query(
          `INSERT INTO bookings (id, trip_id, class, travel_date, seats, passenger, phone,
                                 fare_total, status, departs_at, created_at)
           VALUES ($1, $2, $3, $4::date, $5, $6, $7, $8, $9, $10, $11)`,
          [b.id, b.tripId, b.class, b.date, b.seats, b.passenger, b.phone, b.fareTotal, b.status,
            b.departsAt, b.createdAt],
        );
        await client.query('COMMIT');
        return true;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },
    async finishBooking(id, status, paymentId) {
      const sql = `UPDATE bookings SET status = $2, payment_id = $3 WHERE id = $1 RETURNING ${BOOKING_COLUMNS}`;
      return toBooking((await pool.query(sql, [id, status, paymentId])).rows[0]);
    },
    async getBooking(id) {
      const result = await pool.query(`SELECT ${BOOKING_COLUMNS} FROM bookings WHERE id = $1`, [id]);
      return result.rowCount ? toBooking(result.rows[0]) : null;
    },
    async listBookings(limit) {
      const count = await pool.query('SELECT COUNT(*)::int AS count FROM bookings');
      const rows = await pool.query(
        `SELECT ${BOOKING_COLUMNS} FROM bookings ORDER BY created_at DESC LIMIT $1`,
        [limit],
      );
      return { count: count.rows[0].count, bookings: rows.rows.map(toBooking) };
    },
    async close() {
      await pool.end();
    },
  };
}
