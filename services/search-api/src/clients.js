// Calls to the two services search-api depends on. Both are optional: with no URL set, fares come
// from the built-in table and payment is skipped.
import { builtInFare, errorText } from './logic.js';

const FARE_TIMEOUT_MS = 1500;
const PAYMENT_TIMEOUT_MS = 4000;

export function createFareClient({ fareUrl, log, fetchImpl = fetch }) {
  return async function quote(trip, seatClass, date) {
    const local = { fare: builtInFare(trip.distanceKm, seatClass), surge: 1, source: 'built-in' };
    if (!fareUrl) return local;
    const url = new URL('/fare', fareUrl);
    url.search = new URLSearchParams({ trip: trip.id, class: seatClass, date, km: String(trip.distanceKm) });
    try {
      const response = await fetchImpl(url, { signal: AbortSignal.timeout(FARE_TIMEOUT_MS) });
      if (!response.ok) throw new Error(`fare-service answered ${response.status}`);
      const body = await response.json();
      if (!Number.isInteger(body.fare)) throw new Error('fare-service sent no fare');
      return { fare: body.fare, surge: body.surge, source: 'fare-service' };
    } catch (err) {
      // A search with a plain fare is better than no search.
      log.warn({ err: errorText(err), url: url.toString() }, 'fare-service call failed; using the built-in fare');
      return local;
    }
  };
}

export function createPaymentClient({ paymentUrl, log, fetchImpl = fetch }) {
  return async function pay(booking) {
    if (!paymentUrl) return { status: 'skipped', paymentId: null };
    try {
      const response = await fetchImpl(new URL('/pay', paymentUrl), {
        method: 'POST',
        // The booking id is the key: asking twice about one booking must never charge twice.
        headers: { 'content-type': 'application/json', 'idempotency-key': booking.id },
        body: JSON.stringify({ booking_id: booking.id, amount: booking.fareTotal, currency: 'INR' }),
        signal: AbortSignal.timeout(PAYMENT_TIMEOUT_MS),
      });
      const body = await response.json().catch(() => ({}));
      if (response.status === 200 && body.status === 'paid') {
        return { status: 'paid', paymentId: body.payment_id };
      }
      if (response.status === 402) return { status: 'declined', reason: body.reason ?? 'declined' };
      throw new Error(`payment gateway answered ${response.status}`);
    } catch (err) {
      log.error({ err: errorText(err), bookingId: booking.id }, 'payment call failed');
      return { status: 'error', reason: errorText(err) };
    }
  };
}
