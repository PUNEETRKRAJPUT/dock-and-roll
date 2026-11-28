import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  builtInFare, departureUtc, errorText, formatIst, holdsSeats, isIsoDate, newBookingId, parseBooking,
  parseSearch, searchCacheKey, seatsTaken, ticketJob, todayIst,
} from '../src/logic.js';
import { SEATS_BY_MODE, TRIPS } from '../src/timetable.js';

test('isIsoDate accepts real dates only', () => {
  assert.equal(isIsoDate('2027-03-14'), true);
  assert.equal(isIsoDate('2027-02-30'), false);
  assert.equal(isIsoDate('14-03-2027'), false);
  assert.equal(isIsoDate(undefined), false);
});

test('todayIst is already tomorrow after 18:30 UTC', () => {
  assert.equal(todayIst(new Date('2027-03-13T18:29:00Z')), '2027-03-13');
  assert.equal(todayIst(new Date('2027-03-13T18:30:00Z')), '2027-03-14');
});

test('departureUtc turns an IST timetable time into a UTC instant', () => {
  assert.equal(departureUtc('2027-03-14', '06:10').toISOString(), '2027-03-14T00:40:00.000Z');
  // An early bus leaves on the previous day in UTC: the ticket must not print that date.
  assert.equal(departureUtc('2027-03-14', '04:30').toISOString(), '2027-03-13T23:00:00.000Z');
});

test('formatIst shows a UTC instant as IST', () => {
  assert.equal(formatIst(new Date('2027-03-13T23:00:00Z')), '2027-03-14 04:30 IST');
});

test('builtInFare is distance times the class rate plus the booking fee', () => {
  assert.equal(builtInFare(500, 'CHAIR'), 820);
  assert.equal(builtInFare(260, 'SLEEPER'), 514);
  assert.throws(() => builtInFare(500, 'ROOF'), /unknown class/);
});

test('parseSearch tidies good input and names the problem in bad input', () => {
  assert.deepEqual(parseSearch({ from: 'del', to: ' lko ', date: '2027-03-14' }).value, { from: 'DEL', to: 'LKO', date: '2027-03-14' });
  assert.match(parseSearch({ from: 'DEL', to: 'DEL', date: '2027-03-14' }).error, /different/);
  assert.match(parseSearch({ from: 'Delhi', to: 'LKO', date: '2027-03-14' }).error, /three-letter/);
  assert.match(parseSearch({ from: 'DEL', to: 'LKO' }).error, /YYYY-MM-DD/);
});

test('parseBooking checks every field', () => {
  const good = { tripId: 'del-lko-0610', class: 'chair', date: '2027-03-14', seats: 2, passenger: ' Meera ', phone: '98765 43210' };
  assert.deepEqual(parseBooking(good, '2027-03-14').value, {
    tripId: 'DEL-LKO-0610', class: 'CHAIR', date: '2027-03-14', seats: 2, passenger: 'Meera', phone: '9876543210',
  });
  assert.equal(parseBooking({ ...good, seats: undefined }, '2027-03-14').value.seats, 1);
  assert.match(parseBooking(good, '2027-03-15').error, /in the past/);
  assert.match(parseBooking({ ...good, seats: 0 }, '2027-03-14').error, /seats/);
  assert.match(parseBooking({ ...good, seats: 2.5 }, '2027-03-14').error, /seats/);
  assert.match(parseBooking({ ...good, class: 'ROOF' }, '2027-03-14').error, /class/);
  assert.match(parseBooking({ ...good, phone: '12345' }, '2027-03-14').error, /phone/);
  assert.match(parseBooking({ ...good, passenger: '' }, '2027-03-14').error, /passenger/);
  assert.match(parseBooking(null, '2027-03-14').error, /JSON/);
});

test('an unpaid booking holds its seats for eight minutes, a paid one for good', () => {
  const now = new Date('2027-03-14T10:00:00Z');
  const at = (minutesAgo, status) => ({ status, createdAt: new Date(now.getTime() - minutesAgo * 60_000).toISOString() });
  assert.equal(holdsSeats(at(7, 'pending'), now), true);
  assert.equal(holdsSeats(at(9, 'pending'), now), false);
  assert.equal(holdsSeats(at(900, 'confirmed'), now), true);
  assert.equal(holdsSeats(at(1, 'payment_failed'), now), false);
});

test('seatsTaken adds up only the bookings for that trip, day and class', () => {
  const now = new Date('2027-03-14T10:00:00Z');
  const base = { tripId: 'DEL-LKO-0610', date: '2027-03-15', class: 'CHAIR', status: 'confirmed', createdAt: now.toISOString() };
  const bookings = [
    { ...base, seats: 2 },
    { ...base, seats: 3, status: 'pending' },
    { ...base, seats: 5, status: 'payment_failed' },
    { ...base, seats: 7, class: 'EXEC' },
    { ...base, seats: 11, date: '2027-03-16' },
    { ...base, seats: 13, tripId: 'DEL-LKO-1510' },
  ];
  assert.equal(seatsTaken(bookings, 'DEL-LKO-0610', '2027-03-15', 'CHAIR', now), 5);
});

test('newBookingId is SP plus six characters that are easy to read aloud', () => {
  assert.equal(newBookingId(Buffer.from([0, 1, 2, 3, 4, 5])), 'SPABCDEF');
  assert.match(newBookingId(Buffer.from([255, 254, 31, 32, 99, 7])), /^SP[A-HJ-NP-Z2-9]{6}$/);
});

test('searchCacheKey is one key per route and day', () => {
  assert.equal(searchCacheKey('DEL', 'LKO', '2027-03-14'), 'search:DEL:LKO:2027-03-14');
});

test('ticketJob carries the departure as a UTC instant', () => {
  const booking = { id: 'SPABCDEF', passenger: 'Meera', phone: '9876543210', tripId: 'DEL-BRL-0430', class: 'SEATER', seats: 2, fareTotal: 768, departsAt: '2027-03-13T23:00:00.000Z' };
  const trip = { operator: 'Jhumka Roadlines', mode: 'bus', from: 'DEL', to: 'BRL' };
  assert.deepEqual(ticketJob(booking, trip), {
    booking_id: 'SPABCDEF', passenger: 'Meera', phone: '9876543210', trip_id: 'DEL-BRL-0430',
    operator: 'Jhumka Roadlines', mode: 'bus', from: 'DEL', to: 'BRL', class: 'SEATER', seats: 2,
    fare_total: 768, departs_at: '2027-03-13T23:00:00.000Z',
  });
});

test('errorText finds the reason inside a refused connection', () => {
  assert.equal(errorText(new Error('boom')), 'boom');
  const refused = new AggregateError([new Error('connect ECONNREFUSED ::1:5432'), new Error('connect ECONNREFUSED 127.0.0.1:5432')], '');
  assert.equal(errorText(refused), 'connect ECONNREFUSED ::1:5432; connect ECONNREFUSED 127.0.0.1:5432');
  assert.equal(errorText({ code: 'ETIMEDOUT' }), 'ETIMEDOUT');
  const failedFetch = new TypeError('fetch failed', { cause: new Error('connect ECONNREFUSED 127.0.0.1:8081') });
  assert.equal(errorText(failedFetch), 'fetch failed: connect ECONNREFUSED 127.0.0.1:8081');
});

test('the built-in timetable is well formed', () => {
  assert.equal(TRIPS.length, 16);
  assert.equal(new Set(TRIPS.map((t) => t.id)).size, TRIPS.length);
  for (const trip of TRIPS) {
    assert.match(trip.id, /^[A-Z]{3}-[A-Z]{3}-\d{4}$/);
    assert.ok(SEATS_BY_MODE[trip.mode], `mode of ${trip.id}`);
    assert.match(trip.departsIst, /^\d{2}:\d{2}$/);
  }
});
