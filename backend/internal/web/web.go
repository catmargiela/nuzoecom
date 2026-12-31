// Package web holds what every HTTP handler shares: JSON, errors and middleware.
package web

import (
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
)

const maxJSONBody = 1 << 20

// Error is an answer meant for the caller. Any other error becomes a logged 500.
type Error struct {
	Status  int               `json:"-"`
	Code    string            `json:"code"`
	Message string            `json:"message"`
	Fields  map[string]string `json:"fields,omitempty"`
}

func (e *Error) Error() string { return e.Code + ": " + e.Message }

func NotFound(message string) *Error {
	return &Error{Status: http.StatusNotFound, Code: "not_found", Message: message}
}

func Conflict(message string) *Error {
	return &Error{Status: http.StatusConflict, Code: "conflict", Message: message}
}

func BadRequest(message string) *Error {
	return &Error{Status: http.StatusBadRequest, Code: "bad_request", Message: message}
}

// Invalid reports a message per field ("variants.0.priceCents").
func Invalid(fields map[string]string) *Error {
	return &Error{Status: http.StatusUnprocessableEntity, Code: "invalid", Message: "Vérifiez les champs signalés.", Fields: fields}
}

// Handler is an http.Handler that may fail.
type Handler func(http.ResponseWriter, *http.Request) error

func (h Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	err := h(w, r)
	if err == nil {
		return
	}
	var known *Error
	if !errors.As(err, &known) {
		slog.ErrorContext(r.Context(), "request failed", "method", r.Method, "path", r.URL.Path, "error", err)
		known = &Error{Status: http.StatusInternalServerError, Code: "internal", Message: "Une erreur est survenue. Réessayez."}
	}
	WriteJSON(w, known.Status, map[string]*Error{"error": known})
}

func WriteJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(value); err != nil {
		slog.Error("response not written", "error", err)
	}
}

// ReadJSON decodes one JSON object, refusing unknown fields and anything after it.
func ReadJSON[T any](w http.ResponseWriter, r *http.Request) (T, error) {
	var value T
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxJSONBody))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&value); err != nil {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			return value, &Error{Status: http.StatusRequestEntityTooLarge, Code: "too_large", Message: "Requête trop volumineuse."}
		}
		return value, BadRequest("JSON invalide : " + err.Error())
	}
	if _, err := decoder.Token(); !errors.Is(err, io.EOF) {
		return value, BadRequest("Un seul objet JSON est attendu.")
	}
	return value, nil
}
