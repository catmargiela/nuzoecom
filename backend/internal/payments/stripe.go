// Package payments talks to Stripe.
package payments

import (
	"context"
	"errors"
	"net/http"
	"time"

	"github.com/stripe/stripe-go/v87"
)

// refundKey is the metadata naming our own refund on Stripe's.
const refundKey = "nuzo_refund_id"

type Refund struct {
	ID string
	// Status is processing, succeeded or failed.
	Status    string
	ErrorCode string
}

// RejectedError means Stripe refused for good: no money moved, retrying is pointless.
// Any other error leaves the outcome unknown.
type RejectedError struct{ Code string }

func (e *RejectedError) Error() string { return "refused by Stripe: " + e.Code }

type Stripe struct{ client *stripe.Client }

// NewStripe uses Stripe's own address when url is empty; tests give another.
func NewStripe(key, url string) *Stripe {
	config := &stripe.BackendConfig{
		HTTPClient:        &http.Client{Timeout: 15 * time.Second},
		MaxNetworkRetries: stripe.Int64(1),
		// The default logger writes Stripe's messages, which can hold personal data.
		LeveledLogger: &stripe.LeveledLogger{Level: stripe.LevelNull},
	}
	if url != "" {
		config.URL = stripe.String(url)
	}
	return &Stripe{client: stripe.NewClient(key, stripe.WithBackends(stripe.NewBackendsWithConfig(config)))}
}

// CreateRefund can be repeated with the same id: Stripe answers with the first refund.
func (s *Stripe) CreateRefund(ctx context.Context, id, paymentIntent string, amountCents int) (Refund, error) {
	params := &stripe.RefundCreateParams{
		PaymentIntent: stripe.String(paymentIntent),
		Amount:        stripe.Int64(int64(amountCents)),
		Reason:        stripe.String("requested_by_customer"),
	}
	params.AddMetadata(refundKey, id)
	params.SetIdempotencyKey("nuzo-refund-" + id)
	refund, err := s.client.V1Refunds.Create(ctx, params)
	if err != nil {
		return Refund{}, classify(err)
	}
	return convert(refund), nil
}

// FindRefund looks our refund up on the payment; nil when Stripe never recorded it.
func (s *Stripe) FindRefund(ctx context.Context, id, paymentIntent string) (*Refund, error) {
	params := &stripe.RefundListParams{PaymentIntent: stripe.String(paymentIntent)}
	params.Limit = stripe.Int64(100)
	for refund, err := range s.client.V1Refunds.List(ctx, params).All(ctx) {
		if err != nil {
			return nil, classify(err)
		}
		if refund.Metadata[refundKey] == id {
			found := convert(refund)
			return &found, nil
		}
	}
	return nil, nil
}

func convert(refund *stripe.Refund) Refund {
	out := Refund{ID: refund.ID, Status: "processing"}
	switch refund.Status {
	case stripe.RefundStatusSucceeded:
		out.Status = "succeeded"
	case stripe.RefundStatusFailed, stripe.RefundStatusCanceled:
		out.Status, out.ErrorCode = "failed", string(refund.FailureReason)
	}
	return out
}

func classify(err error) error {
	var known *stripe.Error
	if !errors.As(err, &known) {
		return errors.New("stripe is unreachable")
	}
	status := known.HTTPStatusCode
	if status >= 400 && status < 500 && status != http.StatusConflict && status != http.StatusTooManyRequests && status != http.StatusUnauthorized {
		code := string(known.Code)
		if code == "" {
			code = string(known.Type)
		}
		return &RejectedError{Code: code}
	}
	// The message may quote personal data: only the codes go on.
	return errors.New("stripe error: " + string(known.Type) + " " + string(known.Code))
}
