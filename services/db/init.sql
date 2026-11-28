-- SeatPakki database, version 0: the schema and a small seed.
--
-- The official postgres image runs this file once, when its data directory is empty. It is one
-- transaction: either all of it loads or none of it does.
--
-- Time: every instant is stored in UTC (timestamptz) and shown in IST by whoever displays it.
-- The timetable is the one exception, and on purpose: "the 06:10 from Delhi" is a time on the
-- station clock, so trips.departs_ist is IST wall-clock time with no date and no zone.
--
-- Distances and durations are story numbers, rounded. Do not navigate by them.

BEGIN;

CREATE TABLE cities (
    code  TEXT PRIMARY KEY CHECK (code ~ '^[A-Z]{3}$'),
    name  TEXT NOT NULL UNIQUE,
    state TEXT NOT NULL
);

-- The partners whose seats SeatPakki sells. An operator runs buses or trains, never both.
CREATE TABLE operators (
    id   INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    mode TEXT NOT NULL CHECK (mode IN ('bus', 'train'))
);

-- A route is one direction: Delhi to Lucknow and Lucknow to Delhi are two rows.
CREATE TABLE routes (
    id           INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    operator_id  INT  NOT NULL REFERENCES operators (id),
    from_city    TEXT NOT NULL REFERENCES cities (code),
    to_city      TEXT NOT NULL REFERENCES cities (code),
    distance_km  INT  NOT NULL CHECK (distance_km > 0),
    duration_min INT  NOT NULL CHECK (duration_min > 0),
    UNIQUE (from_city, to_city),
    CHECK (from_city <> to_city)
);

-- A trip is a daily departure on a route. Its id reads as from, to, departure time: DEL-LKO-0610.
CREATE TABLE trips (
    id          TEXT PRIMARY KEY,
    route_id    INT  NOT NULL REFERENCES routes (id),
    departs_ist TIME NOT NULL
);

-- How many seats of each class a trip has. Seats left on a day = total minus that day's bookings.
CREATE TABLE seats (
    trip_id TEXT NOT NULL REFERENCES trips (id),
    class   TEXT NOT NULL CHECK (class IN ('CHAIR', 'EXEC', 'SEATER', 'SLEEPER')),
    total   INT  NOT NULL CHECK (total > 0),
    PRIMARY KEY (trip_id, class)
);

-- The table nobody touches without a backup. It starts empty.
-- A 'pending' booking is a seat held while the user pays; search-api stops counting it after
-- eight minutes. departs_at is the real instant of departure, in UTC.
CREATE TABLE bookings (
    id          TEXT PRIMARY KEY,
    trip_id     TEXT NOT NULL,
    class       TEXT NOT NULL,
    travel_date DATE NOT NULL,
    seats       INT  NOT NULL CHECK (seats > 0),
    passenger   TEXT NOT NULL,
    phone       TEXT NOT NULL,
    fare_total  INT  NOT NULL CHECK (fare_total >= 0),
    status      TEXT NOT NULL CHECK (status IN ('pending', 'confirmed', 'payment_failed')),
    payment_id  TEXT,
    departs_at  TIMESTAMPTZ NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    FOREIGN KEY (trip_id, class) REFERENCES seats (trip_id, class)
);

CREATE INDEX bookings_by_seat_and_day ON bookings (trip_id, class, travel_date);

-- Seed: 12 cities.
INSERT INTO cities (code, name, state) VALUES
    ('DEL', 'Delhi',     'Delhi'),
    ('LKO', 'Lucknow',   'Uttar Pradesh'),
    ('GKP', 'Gorakhpur', 'Uttar Pradesh'),
    ('KNP', 'Kanpur',    'Uttar Pradesh'),
    ('PRY', 'Prayagraj', 'Uttar Pradesh'),
    ('BRL', 'Bareilly',  'Uttar Pradesh'),
    ('PAT', 'Patna',     'Bihar'),
    ('HLD', 'Haldwani',  'Uttarakhand'),
    ('ALM', 'Almora',    'Uttarakhand'),
    ('DDN', 'Dehradun',  'Uttarakhand'),
    ('HRD', 'Haridwar',  'Uttarakhand'),
    ('SML', 'Shimla',    'Himachal Pradesh');

-- Seed: the four partners who are live. (Sarson Safar has not been onboarded yet.)
INSERT INTO operators (name, mode) VALUES
    ('Purvaiya Intercity', 'train'),
    ('Doab Intercity',     'train'),
    ('Jhumka Roadlines',   'bus'),
    ('Buransh Travels',    'bus');

-- Seed: 15 city pairs, each run both ways, so 30 routes. first_departure is IST.
CREATE TEMPORARY TABLE seed_pairs (
    operator        TEXT,
    city_a          TEXT,
    city_b          TEXT,
    distance_km     INT,
    duration_min    INT,
    first_departure TIME
);

INSERT INTO seed_pairs VALUES
    ('Purvaiya Intercity', 'DEL', 'LKO', 500, 400, '06:10'),
    ('Purvaiya Intercity', 'LKO', 'GKP', 270, 240, '07:00'),
    ('Purvaiya Intercity', 'GKP', 'PAT', 260, 240, '06:40'),
    ('Doab Intercity',     'DEL', 'KNP', 440, 330, '06:25'),
    ('Doab Intercity',     'KNP', 'PRY', 200, 160, '07:15'),
    ('Jhumka Roadlines',   'DEL', 'BRL', 260, 330, '04:30'),
    ('Jhumka Roadlines',   'DEL', 'GKP', 780, 840, '05:00'),
    ('Jhumka Roadlines',   'DEL', 'HRD', 220, 300, '05:45'),
    ('Jhumka Roadlines',   'BRL', 'LKO', 250, 300, '05:30'),
    ('Jhumka Roadlines',   'BRL', 'HLD', 100, 150, '05:20'),
    ('Jhumka Roadlines',   'LKO', 'KNP',  90, 120, '05:50'),
    ('Buransh Travels',    'DEL', 'HLD', 290, 420, '05:15'),
    ('Buransh Travels',    'DEL', 'DDN', 250, 360, '04:45'),
    ('Buransh Travels',    'DEL', 'SML', 350, 540, '05:10'),
    ('Buransh Travels',    'HLD', 'ALM',  90, 210, '05:40');

INSERT INTO routes (operator_id, from_city, to_city, distance_km, duration_min)
SELECT o.id, way.from_city, way.to_city, p.distance_km, p.duration_min
FROM seed_pairs p
JOIN operators o ON o.name = p.operator
CROSS JOIN LATERAL (VALUES (p.city_a, p.city_b), (p.city_b, p.city_a)) AS way (from_city, to_city)
ORDER BY p.operator, p.city_a, p.city_b, way.from_city;

-- Seed: a departure every three hours from the first one. Trains run 6 a day and buses 7:
-- 10 train routes x 6 + 20 bus routes x 7 = 200 trips.
INSERT INTO trips (id, route_id, departs_ist)
SELECT r.from_city || '-' || r.to_city || '-' || to_char(p.first_departure + n * interval '3 hours', 'HH24MI'),
       r.id,
       p.first_departure + n * interval '3 hours'
FROM routes r
JOIN operators o ON o.id = r.operator_id
JOIN seed_pairs p
  ON (p.city_a = r.from_city AND p.city_b = r.to_city)
  OR (p.city_b = r.from_city AND p.city_a = r.to_city)
CROSS JOIN LATERAL generate_series(0, CASE o.mode WHEN 'train' THEN 5 ELSE 6 END) AS n;

-- Seed: every train has two classes of chair, every bus has seats and sleeper berths. 400 rows.
INSERT INTO seats (trip_id, class, total)
SELECT t.id, layout.class, layout.total
FROM trips t
JOIN routes r ON r.id = t.route_id
JOIN operators o ON o.id = r.operator_id
JOIN (VALUES ('train', 'CHAIR',   60),
             ('train', 'EXEC',    20),
             ('bus',   'SEATER',  30),
             ('bus',   'SLEEPER', 15)) AS layout (mode, class, total)
  ON layout.mode = o.mode;

DROP TABLE seed_pairs;

COMMIT;
