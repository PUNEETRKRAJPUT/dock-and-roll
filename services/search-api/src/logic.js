// Pure functions: no network, no disk, no clock unless one is passed in. test/ covers this file.
import { HOLD_MINUTES } from './config.js';

const IST_OFFSET_MIN = 330;
const MINUTE_MS = 60_000;
const BOOKING_FEE = 20;
const RUPEES_PER_KM = { CHAIR: 1.6, EXEC: 2.9, SEATER: 1.4, SLEEPER: 1.9 };
const MAX_SEATS_PER_BOOKING = 60;
// No 0, O, 1 or I: a booking id is read out over the phone at a bus stand.
const ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function isIsoDate(text) {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const parsed = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === text;
}

export function todayIst(now = new Date()) {
  return new Date(now.getTime() + IST_OFFSET_MIN * MINUTE_MS).toISOString().slice(0, 10);
}

// The timetable is IST wall-clock time ("06:10"). Everything stored or sent is a UTC instant.
export function departureUtc(date, hhmm) {
  const [hours, minutes] = hhmm.split(':').map(Number);
  const midnightUtc = Date.parse(`${date}T00:00:00Z`);
  return new Date(midnightUtc + (hours * 60 + minutes - IST_OFFSET_MIN) * MINUTE_MS);
}

export function formatIst(instant) {
  const shifted = new Date(instant.getTime() + IST_OFFSET_MIN * MINUTE_MS).toISOString();
  return `${shifted.slice(0, 10)} ${shifted.slice(11, 16)} IST`;
}

// Used when FARE_URL is not set or fare-service does not answer. No surge here.
export function builtInFare(distanceKm, seatClass) {
  const rate = RUPEES_PER_KM[seatClass];
  if (!rate) throw new Error(`unknown class "${seatClass}"`);
  return Math.round(distanceKm * rate) + BOOKING_FEE;
}

export function parseSearch(query) {
  const from = String(query.from ?? '').trim().toUpperCase();
  const to = String(query.to ?? '').trim().toUpperCase();
  const date = String(query.date ?? '').trim();
  if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to)) {
    return { error: 'from and to must be three-letter city codes, for example from=DEL&to=LKO' };
  }
  if (from === to) return { error: 'from and to must be different cities' };
  if (!isIsoDate(date)) return { error: 'date must be a real date written as YYYY-MM-DD' };
  return { value: { from, to, date } };
}

export function parseBooking(body, today) {
  if (body === null || typeof body !== 'object') return { error: 'send a JSON body' };
  const tripId = String(body.tripId ?? '').trim().toUpperCase();
  const seatClass = String(body.class ?? '').trim().toUpperCase();
  const date = String(body.date ?? '').trim();
  const passenger = String(body.passenger ?? '').trim();
  const phone = String(body.phone ?? '').replace(/[\s-]/g, '');
  const seats = body.seats === undefined ? 1 : Number(body.seats);
  if (!/^[A-Z0-9-]{3,40}$/.test(tripId)) return { error: 'tripId is missing or malformed' };
  if (!(seatClass in RUPEES_PER_KM)) return { error: 'class must be CHAIR, EXEC, SEATER or SLEEPER' };
  if (!isIsoDate(date)) return { error: 'date must be a real date written as YYYY-MM-DD' };
  if (date < today) return { error: `date ${date} is in the past (today is ${today} IST)` };
  if (!Number.isInteger(seats) || seats < 1 || seats > MAX_SEATS_PER_BOOKING) {
    return { error: `seats must be a whole number from 1 to ${MAX_SEATS_PER_BOOKING}` };
  }
  if (passenger.length < 2 || passenger.length > 80) return { error: 'passenger must be a name' };
  if (!/^\+?\d{10,13}$/.test(phone)) return { error: 'phone must be 10 to 13 digits' };
  return { value: { tripId, class: seatClass, date, seats, passenger, phone } };
}

// A confirmed booking holds its seats. An unpaid one holds them for HOLD_MINUTES only.
export function holdsSeats(booking, now = new Date()) {
  if (booking.status === 'confirmed') return true;
  if (booking.status !== 'pending') return false;
  return now.getTime() - Date.parse(booking.createdAt) < HOLD_MINUTES * MINUTE_MS;
}

export function seatsTaken(bookings, tripId, date, seatClass, now = new Date()) {
  return bookings
    .filter((b) => b.tripId === tripId && b.date === date && b.class === seatClass && holdsSeats(b, now))
    .reduce((sum, b) => sum + b.seats, 0);
}

export function newBookingId(bytes) {
  let id = 'SP';
  for (const byte of bytes.subarray(0, 6)) id += ID_ALPHABET[byte % ID_ALPHABET.length];
  return id;
}

// Node hides the useful part of a network error: a refused connection to "localhost" is an
// AggregateError with an empty message, and a failed fetch says only "fetch failed" with the
// reason in its cause. Dig the reason out so the log line names the host and port.
export function errorText(err) {
  if (!err?.message && Array.isArray(err?.errors) && err.errors.length > 0) {
    return err.errors.map(errorText).join('; ');
  }
  const text = err?.message || err?.code || String(err);
  return err?.cause ? `${text}: ${errorText(err.cause)}` : text;
}

export function searchCacheKey(from, to, date) {
  return `search:${from}:${to}:${date}`;
}

// What ticket-worker reads from the queue. departs_at is UTC: the worker decides how to show it.
export function ticketJob(booking, trip) {
  return {
    booking_id: booking.id,
    passenger: booking.passenger,
    phone: booking.phone,
    trip_id: booking.tripId,
    operator: trip.operator,
    mode: trip.mode,
    from: trip.from,
    to: trip.to,
    class: booking.class,
    seats: booking.seats,
    fare_total: booking.fareTotal,
    departs_at: booking.departsAt,
  };
}
