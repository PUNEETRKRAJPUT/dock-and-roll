// The store used when there is no database: the built-in timetable, and bookings kept in one JSON
// file under DATA_DIR. Whatever happens to that folder happens to the bookings.
import { accessSync, constants, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { seatsTaken } from './logic.js';
import { CITIES, SEATS_BY_MODE, TRIPS } from './timetable.js';

export function createMemoryStore({ dataDir }) {
  // Fail at start, not at the first booking, if this process may not write here.
  mkdirSync(dataDir, { recursive: true });
  accessSync(dataDir, constants.W_OK);
  const file = join(dataDir, 'bookings.json');
  const bookings = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];

  function save() {
    // Write beside the file, then rename: a kill in the middle never leaves half a file.
    writeFileSync(`${file}.tmp`, JSON.stringify(bookings, null, 2));
    renameSync(`${file}.tmp`, file);
  }

  function withSeats(trip, date) {
    const classes = Object.entries(SEATS_BY_MODE[trip.mode]).map(([seatClass, total]) => ({
      class: seatClass,
      total,
      seatsLeft: total - seatsTaken(bookings, trip.id, date, seatClass),
    }));
    return { ...trip, classes };
  }

  return {
    name: 'built-in',
    bookingsIn: file,
    async ping() {
      return true;
    },
    async listCities() {
      return CITIES;
    },
    async findTrips(from, to, date) {
      return TRIPS.filter((t) => t.from === from && t.to === to).map((t) => withSeats(t, date));
    },
    async getTrip(id, date) {
      const trip = TRIPS.find((t) => t.id === id);
      return trip ? withSeats(trip, date) : null;
    },
    // No await between the check and the write, so two requests cannot both take the last seat.
    async createBooking(booking) {
      const trip = TRIPS.find((t) => t.id === booking.tripId);
      const total = trip ? SEATS_BY_MODE[trip.mode][booking.class] ?? 0 : 0;
      const left = total - seatsTaken(bookings, booking.tripId, booking.date, booking.class);
      if (left < booking.seats) return false;
      bookings.push(booking);
      save();
      return true;
    },
    async finishBooking(id, status, paymentId) {
      const booking = bookings.find((b) => b.id === id);
      booking.status = status;
      booking.paymentId = paymentId;
      save();
      return booking;
    },
    async getBooking(id) {
      return bookings.find((b) => b.id === id) ?? null;
    },
    async listBookings(limit) {
      return { count: bookings.length, bookings: bookings.slice(-limit).reverse() };
    },
    async close() {},
  };
}
