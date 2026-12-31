package payments

import (
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
)

func newTestStripe(t *testing.T, handler http.HandlerFunc) *Stripe {
	srv := httptest.NewServer(handler)
	t.Cleanup(srv.Close)
	return NewStripe("sk_test_x", srv.URL)
}

func TestCreateRefundSendsWhatStripeNeeds(t *testing.T) {
	s := newTestStripe(t, func(w http.ResponseWriter, r *http.Request) {
		_ = r.ParseForm()
		if r.URL.Path != "/v1/refunds" || r.Header.Get("Idempotency-Key") != "nuzo-refund-abc" || r.Form.Get("payment_intent") != "pi_1" ||
			r.Form.Get("amount") != "1250" || r.Form.Get("metadata[nuzo_refund_id]") != "abc" {
			t.Errorf("unexpected request: %s %v %v", r.URL.Path, r.Header, r.Form)
		}
		fmt.Fprint(w, `{"id": "re_1", "object": "refund", "status": "succeeded"}`)
	})
	got, err := s.CreateRefund(t.Context(), "abc", "pi_1", 1250)
	if err != nil || got != (Refund{ID: "re_1", Status: "succeeded"}) {
		t.Errorf("got %+v, %v", got, err)
	}
}

func TestErrorsTellRefusedFromUnknown(t *testing.T) {
	for status, wantRejected := range map[int]bool{400: true, 401: false, 429: false, 500: false} {
		s := newTestStripe(t, func(w http.ResponseWriter, _ *http.Request) {
			w.WriteHeader(status)
			fmt.Fprint(w, `{"error": {"type": "invalid_request_error", "code": "charge_already_refunded"}}`)
		})
		_, err := s.CreateRefund(t.Context(), "abc", "pi_1", 1250)
		var rejected *RejectedError
		if err == nil || errors.As(err, &rejected) != wantRejected {
			t.Errorf("status %d: %v", status, err)
		}
	}
}

func TestFindRefund(t *testing.T) {
	s := newTestStripe(t, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("payment_intent") != "pi_1" {
			t.Errorf("unexpected query %v", r.URL.Query())
		}
		fmt.Fprint(w, `{"object": "list", "has_more": false, "url": "/v1/refunds", "data": [
			{"id": "re_other", "object": "refund", "status": "succeeded", "metadata": {}},
			{"id": "re_1", "object": "refund", "status": "pending", "metadata": {"nuzo_refund_id": "abc"}}]}`)
	})
	if got, err := s.FindRefund(t.Context(), "abc", "pi_1"); err != nil || got == nil || got.ID != "re_1" || got.Status != "processing" {
		t.Errorf("got %+v, %v", got, err)
	}
	if got, err := s.FindRefund(t.Context(), "nope", "pi_1"); err != nil || got != nil {
		t.Errorf("got %+v, %v", got, err)
	}
}
