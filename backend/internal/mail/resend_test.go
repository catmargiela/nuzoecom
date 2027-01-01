package mail

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestResend(t *testing.T) {
	var keys []string
	var got resendRequest
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer re_test" || r.UserAgent() == "" || r.Method != "POST" {
			t.Errorf("unexpected request: %s %v", r.Method, r.Header)
		}
		keys = append(keys, r.Header.Get("Idempotency-Key"))
		if err := json.NewDecoder(r.Body).Decode(&got); err != nil {
			t.Error(err)
		}
		_, _ = w.Write([]byte(`{"id":"1"}`))
	}))
	defer srv.Close()
	sender := Resend{Key: "re_test", From: "commandes@example.test", URL: srv.URL}
	message := Message{ID: "a", To: "camille@example.test", ReplyTo: "boutique@example.test", Subject: "Commande n° 12", Body: "Bonjour Zoé,\nÀ bientôt"}
	for range 2 {
		if err := sender.Send(context.Background(), message); err != nil {
			t.Fatal(err)
		}
	}
	want := resendRequest{From: `NUZO <commandes@example.test>`, To: message.To, ReplyTo: message.ReplyTo, Subject: message.Subject, Text: message.Body}
	if got != want {
		t.Errorf("sent %+v, want %+v", got, want)
	}
	// The storefront computes the same key: see lib/email/transport.ts.
	if want := "b9c52188dbaca1d8f892643cd3bf48ad36eaabfb06c26a80c9f357913cf89b37"; keys[0] != want {
		t.Errorf("key %q, want %q", keys[0], want)
	}
	message.Body = "autre"
	if err := sender.Send(context.Background(), message); err != nil {
		t.Fatal(err)
	}
	if keys[0] == "" || keys[0] != keys[1] || keys[1] == keys[2] {
		t.Errorf("idempotency keys %q", keys)
	}
}

func TestResendRefusal(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusForbidden)
		_, _ = w.Write([]byte(`{"statusCode":403,"name":"validation_error","message":"camille@example.test is not allowed"}`))
	}))
	defer srv.Close()
	sender := Resend{Key: "re_test", From: "commandes@example.test", URL: srv.URL}
	err := sender.Send(context.Background(), Message{To: "camille@example.test"})
	if code := errorCode(err); code != "403_validation_error" {
		t.Errorf("code %q", code)
	}
	for _, to := range []string{"a@example.test, b@example.test", "a@example.test\r\nBcc: b@example.test", ""} {
		var refused *failure
		if err := sender.Send(context.Background(), Message{To: to}); !errors.As(err, &refused) || refused.code != "recipient" {
			t.Errorf("%q: %v", to, err)
		}
	}
}
