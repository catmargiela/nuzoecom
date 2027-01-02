package web

import (
	"errors"
	"io"
	"log/slog"
	"net"
	"net/http"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"
)

var uuidPattern = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)

func IsUUID(value string) bool { return uuidPattern.MatchString(value) }

// PathID reads {id}; a malformed one cannot exist, so it is simply not found.
func PathID(r *http.Request) (string, error) {
	id := r.PathValue("id")
	if !IsUUID(id) {
		return "", NotFound("Élément introuvable.")
	}
	return id, nil
}

// FormFile reads the "file" field of a multipart form, of at most max bytes. The other fields
// are then in r.PostFormValue.
func FormFile(w http.ResponseWriter, r *http.Request, max int64, missing, tooLarge string) ([]byte, error) {
	refused := &Error{Status: http.StatusRequestEntityTooLarge, Code: "too_large", Message: tooLarge}
	r.Body = http.MaxBytesReader(w, r.Body, max+64<<10)
	file, header, err := r.FormFile("file")
	if err != nil {
		var limit *http.MaxBytesError
		if errors.As(err, &limit) {
			return nil, refused
		}
		return nil, BadRequest(missing)
	}
	defer r.MultipartForm.RemoveAll()
	defer file.Close()
	if header.Size > max {
		return nil, refused
	}
	return io.ReadAll(file)
}

// Page is the window of a list, from ?page= and ?limit=.
type Page struct {
	Limit  int
	Offset int
}

const (
	defaultLimit = 50
	maxLimit     = 200
	maxPage      = 10_000
)

// PageFrom reads the window; most lowers the usual maximum when given.
func PageFrom(r *http.Request, most ...int) Page {
	limit := clamp(queryInt(r, "limit", defaultLimit), 1, slices.Min(append(most, maxLimit)))
	page := clamp(queryInt(r, "page", 1), 1, maxPage)
	return Page{Limit: limit, Offset: (page - 1) * limit}
}

func queryInt(r *http.Request, name string, fallback int) int {
	value, err := strconv.Atoi(r.URL.Query().Get(name))
	if err != nil {
		return fallback
	}
	return value
}

func clamp(value, low, high int) int { return max(low, min(value, high)) }

// List is the shape of every paginated answer.
type List[T any] struct {
	Items []T `json:"items"`
	Total int `json:"total"`
}

// LikePattern makes a "contains" pattern in which the term's own wildcards are literal.
func LikePattern(term string) string {
	return "%" + strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(strings.TrimSpace(term)) + "%"
}

// ClientIP is the visitor's address, for rate limits. The last X-Forwarded-For entry is
// the one written by our own proxy; earlier ones can be forged.
func ClientIP(r *http.Request, trustProxy bool) string {
	if trustProxy {
		hops := strings.Split(strings.Join(r.Header.Values("X-Forwarded-For"), ","), ",")
		if ip := net.ParseIP(strings.TrimSpace(hops[len(hops)-1])); ip != nil {
			return ip.String()
		}
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

type statusRecorder struct {
	http.ResponseWriter
	status int
}

func (s *statusRecorder) WriteHeader(status int) {
	s.status = status
	s.ResponseWriter.WriteHeader(status)
}

func (s *statusRecorder) Unwrap() http.ResponseWriter { return s.ResponseWriter }

// Common logs each request (never its query, which may hold personal data), turns a
// panic into a 500 and sets the headers every answer needs.
func Common(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		recorder := &statusRecorder{ResponseWriter: w, status: http.StatusOK}
		defer func() {
			if cause := recover(); cause != nil {
				slog.Error("panic", "path", r.URL.Path, "cause", cause)
				WriteJSON(recorder, http.StatusInternalServerError, map[string]*Error{"error": {Code: "internal", Message: "Une erreur est survenue. Réessayez."}})
			}
			slog.Info("request", "method", r.Method, "path", r.URL.Path, "status", recorder.status, "duration", time.Since(start))
		}()
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
		next.ServeHTTP(recorder, r)
	})
}
