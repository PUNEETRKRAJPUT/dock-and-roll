// The whole frontend: search, show results, book. It only ever calls /api/... on its own origin;
// whatever serves this page (Vite while developing, the proxy in production) passes those calls on.
const API = '/api';

const searchForm = document.querySelector('#search');
const passengerForm = document.querySelector('#passenger');
const statusLine = document.querySelector('#status');
const results = document.querySelector('#results');
const about = document.querySelector('#about');

async function api(path, options) {
  let response;
  try {
    response = await fetch(API + path, options);
  } catch {
    throw new Error('Cannot reach the server. Is anything answering /api?');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(body?.error ?? `The server answered ${response.status} for ${path}`);
  }
  return body;
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function say(text, isError = false) {
  statusLine.textContent = text;
  statusLine.className = isError ? 'error' : '';
}

// IST is UTC+05:30 all year, so "today in India" needs no time zone database.
function todayIst() {
  return new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
}

function duration(minutes) {
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
}

// "2027-03-12 22:30 IST" becomes "22:30", with "+1" if it is not the day that was searched.
function clock(istText, searchedDate) {
  const time = istText.slice(11, 16);
  return istText.startsWith(searchedDate) ? time : `${time} +1`;
}

function tripCard(trip, date) {
  const card = element('li', '', 'trip');
  card.append(
    element('strong', `${clock(trip.departsIst, date)} to ${clock(trip.arrivesIst, date)}`),
    element('span', `${trip.operator} (${trip.mode}), ${duration(trip.durationMin)}`),
  );
  for (const seat of trip.classes) {
    const row = element('div', '', 'seat');
    const surge = seat.surge > 1 ? ` (rush x${seat.surge})` : '';
    row.append(element('span', `${seat.class}: Rs ${seat.fare}${surge}, ${seat.seatsLeft} left`));
    const button = element('button', seat.seatsLeft > 0 ? 'Book' : 'Sold out');
    button.type = 'button';
    button.disabled = seat.seatsLeft < 1;
    button.addEventListener('click', () => book(trip, seat.class, date));
    row.append(button);
    card.append(row);
  }
  return card;
}

async function search() {
  const { from, to, date } = Object.fromEntries(new FormData(searchForm));
  say('Searching...');
  results.replaceChildren();
  try {
    const found = await api(`/search?${new URLSearchParams({ from, to, date })}`);
    results.replaceChildren(...found.trips.map((trip) => tripCard(trip, date)));
    const where = found.cached ? 'from the cache' : `from ${found.source}`;
    say(found.trips.length ? `${found.trips.length} departures, ${where}.` : 'No departures on this route.');
  } catch (error) {
    say(error.message, true);
  }
}

async function book(trip, seatClass, date) {
  const { passenger, phone, seats } = Object.fromEntries(new FormData(passengerForm));
  if (!passenger || !phone) {
    say('Fill in the passenger name and phone first.', true);
    return;
  }
  say('Booking...');
  try {
    const booking = await api('/bookings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ tripId: trip.id, class: seatClass, date, seats: Number(seats), passenger, phone }),
    });
    await search();
    say(`Booked. Your booking id is ${booking.id}, Rs ${booking.fareTotal}. Ticket: ${booking.ticket}.`);
  } catch (error) {
    say(error.message, true);
  }
}

async function start() {
  searchForm.elements.date.value = todayIst();
  searchForm.elements.date.min = todayIst();
  searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    search();
  });
  passengerForm.addEventListener('submit', (event) => event.preventDefault());
  try {
    const { cities } = await api('/cities');
    for (const select of [searchForm.elements.from, searchForm.elements.to]) {
      select.replaceChildren(...cities.map((city) => {
        const option = element('option', `${city.name} (${city.code})`);
        option.value = city.code;
        return option;
      }));
    }
    searchForm.elements.from.value = 'DEL';
    searchForm.elements.to.value = 'LKO';
    say('Pick a route and a date.');
    // Says which copy of the API answered and what it is connected to.
    const health = await api('/health');
    about.textContent = `search-api ${health.version} on ${health.instance}. Trips: ${health.trips}. Redis: ${health.redis}.`;
  } catch (error) {
    say(error.message, true);
  }
}

start();
