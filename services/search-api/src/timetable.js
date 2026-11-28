// The built-in list, used only when DATABASE_URL is not set. It is a small slice of the real
// timetable in services/db/init.sql: same trip ids, same distances, far fewer departures.

export const CITIES = [
  { code: 'DEL', name: 'Delhi', state: 'Delhi' },
  { code: 'LKO', name: 'Lucknow', state: 'Uttar Pradesh' },
  { code: 'GKP', name: 'Gorakhpur', state: 'Uttar Pradesh' },
  { code: 'BRL', name: 'Bareilly', state: 'Uttar Pradesh' },
  { code: 'HLD', name: 'Haldwani', state: 'Uttarakhand' },
];

export const SEATS_BY_MODE = {
  train: { CHAIR: 60, EXEC: 20 },
  bus: { SEATER: 30, SLEEPER: 15 },
};

// Each pair runs both ways at the same times.
const PAIRS = [
  { a: 'DEL', b: 'LKO', operator: 'Purvaiya Intercity', mode: 'train', distanceKm: 500, durationMin: 400, departs: ['06:10', '15:10'] },
  { a: 'LKO', b: 'GKP', operator: 'Purvaiya Intercity', mode: 'train', distanceKm: 270, durationMin: 240, departs: ['07:00', '16:00'] },
  { a: 'DEL', b: 'BRL', operator: 'Jhumka Roadlines', mode: 'bus', distanceKm: 260, durationMin: 330, departs: ['04:30', '22:30'] },
  { a: 'DEL', b: 'HLD', operator: 'Buransh Travels', mode: 'bus', distanceKm: 290, durationMin: 420, departs: ['05:15', '20:15'] },
];

function tripsOneWay(pair, from, to) {
  return pair.departs.map((departsIst) => ({
    id: `${from}-${to}-${departsIst.replace(':', '')}`,
    from,
    to,
    operator: pair.operator,
    mode: pair.mode,
    distanceKm: pair.distanceKm,
    durationMin: pair.durationMin,
    departsIst,
  }));
}

export const TRIPS = PAIRS.flatMap((pair) => [
  ...tripsOneWay(pair, pair.a, pair.b),
  ...tripsOneWay(pair, pair.b, pair.a),
]);
