// payment-mock is a fake payment gateway. It stands in for ChuktaPay so that payments can be
// tested with no real money, and it can be told to be slow (LATENCY_MS) or to fail (FAIL_RATE).
package main

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"log/slog"
	mathrand "math/rand"
	"net"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"sync"
	"syscall"
	"time"
)

// Docker waits 10 seconds between SIGTERM and SIGKILL. Finish well inside that.
const shutdownLimit = 4 * time.Second

type payRequest struct {
	BookingID string `json:"booking_id"`
	Amount    int    `json:"amount"`
	Currency  string `json:"currency"`
}

type payResponse struct {
	Status    string `json:"status"`
	PaymentID string `json:"payment_id,omitempty"`
	BookingID string `json:"booking_id"`
	Amount    int    `json:"amount"`
	Currency  string `json:"currency"`
	Reason    string `json:"reason,omitempty"`
}

// outcome is what one payment attempt was told, kept so a retry can be told the same thing.
type outcome struct {
	code int
	body payResponse
}

type gateway struct {
	failRate float64
	latency  time.Duration
	version  string
	log      *slog.Logger

	mu sync.Mutex
	// Answers by Idempotency-Key. Kept in memory only: a restart forgets every payment.
	seen map[string]outcome
}

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil)).With("service", "payment-mock")

	failRate, err := envFloat("FAIL_RATE", 0)
	if err != nil || failRate < 0 || failRate > 1 {
		logger.Error("FAIL_RATE must be a number from 0 to 1", "value", os.Getenv("FAIL_RATE"))
		os.Exit(1)
	}
	latencyMs, err := envInt("LATENCY_MS", 0)
	if err != nil || latencyMs < 0 {
		logger.Error("LATENCY_MS must be a whole number of milliseconds", "value", os.Getenv("LATENCY_MS"))
		os.Exit(1)
	}

	g := &gateway{
		failRate: failRate,
		latency:  time.Duration(latencyMs) * time.Millisecond,
		version:  envString("APP_VERSION", "0.1.0"),
		log:      logger,
		seen:     make(map[string]outcome),
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/health", g.health)
	mux.HandleFunc("/pay", g.pay)

	server := &http.Server{
		Addr:              net.JoinHostPort(envString("HOST", "0.0.0.0"), envString("PORT", "4000")),
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
	}

	// A context that ends when the process is asked to stop.
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM, syscall.SIGINT)
	defer stop()

	failed := make(chan error, 1)
	go func() {
		failed <- server.ListenAndServe()
	}()
	logger.Info("payment-mock ready", "addr", server.Addr, "fail_rate", failRate, "latency_ms", latencyMs, "version", g.version)

	select {
	case err := <-failed:
		if !errors.Is(err, http.ErrServerClosed) {
			logger.Error("cannot listen", "error", err.Error())
			os.Exit(1)
		}
	case <-ctx.Done():
	}

	logger.Info("signal received; finishing requests in flight")
	limit, cancel := context.WithTimeout(context.Background(), shutdownLimit)
	defer cancel()
	// Shutdown stops accepting, waits for open requests and closes idle connections.
	if err := server.Shutdown(limit); err != nil {
		logger.Error("requests did not finish in time", "error", err.Error())
		os.Exit(1)
	}
	logger.Info("stopped cleanly")
}

func (g *gateway) health(w http.ResponseWriter, r *http.Request) {
	instance, _ := os.Hostname()
	writeJSON(w, http.StatusOK, map[string]any{
		"status":     "ok",
		"service":    "payment-mock",
		"version":    g.version,
		"instance":   instance,
		"fail_rate":  g.failRate,
		"latency_ms": g.latency.Milliseconds(),
	})
}

func (g *gateway) pay(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]any{"error": "use POST"})
		return
	}
	var req payRequest
	body := http.MaxBytesReader(w, r.Body, 64*1024)
	if err := json.NewDecoder(body).Decode(&req); err != nil || req.BookingID == "" || req.Amount <= 0 {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "send JSON with booking_id and a positive amount"})
		return
	}
	if req.Currency == "" {
		req.Currency = "INR"
	}
	key := r.Header.Get("Idempotency-Key")

	// The bank takes its time. A request that is waiting here still finishes during shutdown.
	time.Sleep(g.latency)

	// Decide once per key. A second request with the same key gets the first answer back, so a
	// retry can never charge twice.
	g.mu.Lock()
	result, replayed := outcome{}, false
	if key != "" {
		result, replayed = g.seen[key]
	}
	if !replayed {
		result = g.decide(req)
		if key != "" {
			g.seen[key] = result
		}
	}
	g.mu.Unlock()

	if replayed {
		w.Header().Set("Idempotent-Replay", "true")
	}
	g.log.Info("payment "+result.body.Status,
		"booking_id", result.body.BookingID,
		"amount", result.body.Amount,
		"payment_id", result.body.PaymentID,
		"idempotency_key", key,
		"replayed", replayed)
	writeJSON(w, result.code, result.body)
}

func (g *gateway) decide(req payRequest) outcome {
	answer := payResponse{BookingID: req.BookingID, Amount: req.Amount, Currency: req.Currency}
	if mathrand.Float64() < g.failRate {
		answer.Status = "failed"
		answer.Reason = "declined by the mock bank (FAIL_RATE)"
		return outcome{code: http.StatusPaymentRequired, body: answer}
	}
	answer.Status = "paid"
	answer.PaymentID = newPaymentID()
	return outcome{code: http.StatusOK, body: answer}
}

func newPaymentID() string {
	raw := make([]byte, 6)
	if _, err := rand.Read(raw); err != nil {
		return "pay_" + strconv.FormatInt(time.Now().UnixNano(), 36)
	}
	return "pay_" + hex.EncodeToString(raw)
}

func writeJSON(w http.ResponseWriter, code int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	// The only way this fails is a client that has gone away; there is nobody left to tell.
	_ = json.NewEncoder(w).Encode(body)
}

func envString(name, fallback string) string {
	if value := os.Getenv(name); value != "" {
		return value
	}
	return fallback
}

func envInt(name string, fallback int) (int, error) {
	raw := os.Getenv(name)
	if raw == "" {
		return fallback, nil
	}
	return strconv.Atoi(raw)
}

func envFloat(name string, fallback float64) (float64, error) {
	raw := os.Getenv(name)
	if raw == "" {
		return fallback, nil
	}
	return strconv.ParseFloat(raw, 64)
}
