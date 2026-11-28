import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.DateTimeException;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.Executors;

/**
 * fare-service turns a seat into a price: distance times a rate for the class, times surge.
 * Surge is a plain rule table by travel date with a hard cap. Festival specials never surge.
 * One file, JDK only: compile with "javac -d out FareService.java", run with "java -cp out FareService".
 */
public class FareService {

    static final String SERVICE = "fare-service";
    static final int MB = 1024 * 1024;
    static final int BOOKING_FEE = 20;
    static final double SURGE_CAP = 1.5;
    static final double FRIDAY_SURGE = 1.25;
    static final double WEEKEND_SURGE = 1.10;
    static final double RUSH_SURGE = 1.40;
    // Seconds that requests in flight are given to finish after SIGTERM.
    static final int STOP_DELAY_SECONDS = 2;

    // Rupees per kilometre. Trains sell CHAIR and EXEC, buses sell SEATER and SLEEPER.
    static final Map<String, Double> RATES = Map.of("CHAIR", 1.6, "EXEC", 2.9, "SEATER", 1.4, "SLEEPER", 1.9);

    // FARE_CACHE_MB megabytes, kept for the life of the process so the memory stays in use.
    static final List<byte[]> fareCache = new ArrayList<>();
    static final Set<LocalDate> rushDates = new HashSet<>();

    static String version = "0.1.0";
    static volatile HttpServer server;
    static volatile int exitCode = 0;

    public static void main(String[] args) throws Exception {
        version = env("APP_VERSION", "0.1.0");
        String host = env("HOST", "0.0.0.0");
        int port = envInt("PORT", 8081);
        int cacheMb = envInt("FARE_CACHE_MB", 0);
        int warmupMs = envInt("WARMUP_MS", 0);
        readRushDates(env("RUSH_DATES", ""));

        // A JVM stopped by SIGTERM runs this hook and would then exit with 143. halt() lets the
        // service report its own exit code instead: 0 for a clean stop.
        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            HttpServer running = server;
            if (running != null) {
                log("info", "signal received; finishing requests in flight");
                running.stop(STOP_DELAY_SECONDS);
            }
            if (exitCode == 0) {
                log("info", "stopped cleanly");
            }
            Runtime.getRuntime().halt(exitCode);
        }));

        fillFareCache(cacheMb);
        if (warmupMs > 0) {
            log("info", "warming up", "warmup_ms", String.valueOf(warmupMs));
            Thread.sleep(warmupMs);
        }

        HttpServer created = HttpServer.create(new InetSocketAddress(host, port), 0);
        created.createContext("/health", FareService::handleHealth);
        created.createContext("/fare", FareService::handleFare);
        created.setExecutor(Executors.newFixedThreadPool(8));
        created.start();
        server = created;
        log("info", "fare-service ready",
            "addr", host + ":" + port,
            "version", version,
            "fare_cache_mb", String.valueOf(cacheMb),
            "max_heap_mb", String.valueOf(Runtime.getRuntime().maxMemory() / MB),
            "rush_dates", String.valueOf(rushDates.size()));
    }

    static void fillFareCache(int megabytes) {
        try {
            for (int i = 0; i < megabytes; i++) {
                byte[] block = new byte[MB];
                // Write to every page so the operating system really hands the memory over.
                for (int offset = 0; offset < MB; offset += 4096) {
                    block[offset] = 1;
                }
                fareCache.add(block);
            }
        } catch (OutOfMemoryError e) {
            fareCache.clear();
            fatal("out of memory filling the fare cache: FARE_CACHE_MB=" + megabytes
                + " but the JVM may use at most " + (Runtime.getRuntime().maxMemory() / MB) + " MB of heap");
        }
    }

    static void readRushDates(String list) {
        for (String item : list.split(",")) {
            String text = item.trim();
            if (text.isEmpty()) {
                continue;
            }
            try {
                rushDates.add(LocalDate.parse(text));
            } catch (DateTimeException e) {
                fatal("RUSH_DATES must be dates like 2027-03-12,2027-03-13 but has \"" + text + "\"");
            }
        }
    }

    static void handleHealth(HttpExchange exchange) throws IOException {
        send(exchange, 200, "{\"status\":\"ok\",\"service\":\"" + SERVICE + "\""
            + ",\"version\":" + quote(version)
            + ",\"instance\":" + quote(env("HOSTNAME", "unknown"))
            + ",\"fare_cache_mb\":" + fareCache.size()
            + ",\"max_heap_mb\":" + (Runtime.getRuntime().maxMemory() / MB) + "}");
    }

    static void handleFare(HttpExchange exchange) throws IOException {
        if (!"GET".equals(exchange.getRequestMethod())) {
            send(exchange, 405, "{\"error\":\"use GET\"}");
            return;
        }
        try {
            send(exchange, 200, quoteFare(query(exchange)));
        } catch (IllegalArgumentException | DateTimeException e) {
            send(exchange, 400, "{\"error\":" + quote(String.valueOf(e.getMessage())) + "}");
        }
    }

    // GET /fare?trip=DEL-LKO-0610&class=CHAIR&date=2027-03-12 and optionally &km=500
    static String quoteFare(Map<String, String> params) {
        String trip = params.get("trip");
        String seatClass = params.get("class");
        String dateText = params.get("date");
        if (trip == null || trip.isBlank() || seatClass == null || dateText == null) {
            throw new IllegalArgumentException("trip, class and date are required");
        }
        seatClass = seatClass.toUpperCase(Locale.ROOT);
        Double rate = RATES.get(seatClass);
        if (rate == null) {
            throw new IllegalArgumentException("class must be CHAIR, EXEC, SEATER or SLEEPER");
        }
        LocalDate date = LocalDate.parse(dateText);
        int km = distanceKm(trip, params.get("km"));

        List<String> rules = new ArrayList<>();
        double surge = surgeFor(trip, date, rules);
        long base = Math.round(km * rate) + BOOKING_FEE;
        long fare = Math.round(km * rate * surge) + BOOKING_FEE;

        StringBuilder rulesJson = new StringBuilder("[");
        for (int i = 0; i < rules.size(); i++) {
            rulesJson.append(i == 0 ? "" : ",").append(quote(rules.get(i)));
        }
        rulesJson.append("]");

        log("info", "fare quoted", "trip", trip, "class", seatClass, "date", date.toString(),
            "fare", String.valueOf(fare), "surge", String.format(Locale.ROOT, "%.2f", surge));
        return "{\"trip\":" + quote(trip)
            + ",\"class\":" + quote(seatClass)
            + ",\"date\":" + quote(date.toString())
            + ",\"km\":" + km
            + ",\"base\":" + base
            + ",\"surge\":" + String.format(Locale.ROOT, "%.2f", surge)
            + ",\"rules\":" + rulesJson
            + ",\"fare\":" + fare
            + ",\"currency\":\"INR\"}";
    }

    // The rule table. Every rule that matches multiplies the fare; the result never passes the cap.
    static double surgeFor(String trip, LocalDate date, List<String> rules) {
        if (trip.toUpperCase(Locale.ROOT).endsWith("-FS")) {
            rules.add("festival-special");
            return 1.0;
        }
        double factor = 1.0;
        DayOfWeek day = date.getDayOfWeek();
        if (day == DayOfWeek.FRIDAY) {
            factor = factor * FRIDAY_SURGE;
            rules.add("friday");
        }
        if (day == DayOfWeek.SATURDAY || day == DayOfWeek.SUNDAY) {
            factor = factor * WEEKEND_SURGE;
            rules.add("weekend");
        }
        if (rushDates.contains(date)) {
            factor = factor * RUSH_SURGE;
            rules.add("rush");
        }
        if (factor > SURGE_CAP) {
            factor = SURGE_CAP;
            rules.add("capped");
        }
        return factor;
    }

    static int distanceKm(String trip, String kmText) {
        if (kmText != null) {
            int km = Integer.parseInt(kmText.trim());
            if (km < 1 || km > 5000) {
                throw new IllegalArgumentException("km must be from 1 to 5000");
            }
            return km;
        }
        // No distance sent: derive a steady one from the trip id, so one trip always costs the same.
        return 100 + Math.floorMod(trip.hashCode(), 700);
    }

    static Map<String, String> query(HttpExchange exchange) {
        Map<String, String> params = new HashMap<>();
        String raw = exchange.getRequestURI().getRawQuery();
        if (raw == null) {
            return params;
        }
        for (String pair : raw.split("&")) {
            int cut = pair.indexOf('=');
            if (cut < 1) {
                continue;
            }
            String key = URLDecoder.decode(pair.substring(0, cut), StandardCharsets.UTF_8);
            String value = URLDecoder.decode(pair.substring(cut + 1), StandardCharsets.UTF_8);
            params.put(key, value);
        }
        return params;
    }

    static void send(HttpExchange exchange, int status, String json) throws IOException {
        byte[] body = json.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json");
        exchange.sendResponseHeaders(status, body.length);
        try (OutputStream out = exchange.getResponseBody()) {
            out.write(body);
        }
    }

    static String env(String name, String fallback) {
        String value = System.getenv(name);
        if (value == null || value.isBlank()) {
            return fallback;
        }
        return value.trim();
    }

    static int envInt(String name, int fallback) {
        String raw = env(name, String.valueOf(fallback));
        try {
            int value = Integer.parseInt(raw);
            if (value >= 0) {
                return value;
            }
        } catch (NumberFormatException e) {
            // Falls through to the message below.
        }
        fatal(name + " must be a whole number, got \"" + raw + "\"");
        return fallback;
    }

    static void fatal(String message) {
        log("fatal", message);
        exitCode = 1;
        System.exit(1);
    }

    // One JSON object per line on stdout. Fields come in pairs: name, value.
    static synchronized void log(String level, String message, String... fields) {
        StringBuilder line = new StringBuilder();
        line.append("{\"time\":").append(quote(Instant.now().toString()));
        line.append(",\"level\":").append(quote(level));
        line.append(",\"service\":").append(quote(SERVICE));
        line.append(",\"msg\":").append(quote(message));
        for (int i = 0; i + 1 < fields.length; i += 2) {
            line.append(",").append(quote(fields[i])).append(":").append(quote(fields[i + 1]));
        }
        line.append("}");
        System.out.println(line);
    }

    static String quote(String text) {
        StringBuilder out = new StringBuilder("\"");
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c == '"') {
                out.append("\\\"");
            } else if (c == '\\') {
                out.append("\\\\");
            } else if (c < 0x20) {
                out.append(' ');
            } else {
                out.append(c);
            }
        }
        out.append("\"");
        return out.toString();
    }
}
