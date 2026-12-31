package mail

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/mail"
	"regexp"
	"strings"
	"time"
)

const (
	resendURL   = "https://api.resend.com/emails"
	sendTimeout = 30 * time.Second
	fromName    = "NUZO"
	// ShopAddress is the mailbox the shop reads: customers' answers go there.
	ShopAddress = "nuzo.contact@gmail.com"
)

// Resend sends through resend.com. From must belong to a domain verified there.
type Resend struct {
	Key, From string
	// URL replaces Resend's address in tests.
	URL string
}

type resendRequest struct {
	From    string `json:"from"`
	To      string `json:"to"`
	ReplyTo string `json:"reply_to"`
	Subject string `json:"subject"`
	Text    string `json:"text"`
}

// failure holds a short code safe to store: never the service's message, which may quote the address.
type failure struct {
	code  string
	cause error
}

func (f *failure) Error() string    { return f.code + ": " + f.cause.Error() }
func (f *failure) Unwrap() error    { return f.cause }
func (f *failure) MailCode() string { return f.code }

func (s Resend) Send(ctx context.Context, message Message) error {
	to, err := mail.ParseAddress(message.To)
	if err != nil || to.Address != message.To {
		return &failure{"recipient", errors.New("invalid recipient")}
	}
	from := fromName + " <" + s.From + ">"
	body, err := json.Marshal(resendRequest{From: from, To: message.To, ReplyTo: ShopAddress, Subject: message.Subject, Text: message.Body})
	if err != nil {
		return &failure{"message", err}
	}
	address := s.URL
	if address == "" {
		address = resendURL
	}
	ctx, cancel := context.WithTimeout(ctx, sendTimeout)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, address, bytes.NewReader(body))
	if err != nil {
		return &failure{"request", err}
	}
	req.Header.Set("Authorization", "Bearer "+s.Key)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("User-Agent", "nuzo-backend/1.0") // Resend refuses requests without one
	if message.ID != "" {
		// Sent again after a lost answer, the same e-mail leaves only once. The storefront sends
		// from the same outbox: lib/email/transport.ts must build the same request and key.
		sum := sha256.Sum256([]byte(strings.Join([]string{message.ID, from, message.To, message.Subject, message.Body}, "\x00")))
		req.Header.Set("Idempotency-Key", hex.EncodeToString(sum[:]))
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return &failure{"connect", err}
	}
	defer res.Body.Close()
	if res.StatusCode >= 200 && res.StatusCode < 300 {
		return nil
	}
	return &failure{refusal(res), errors.New(res.Status)}
}

var errorName = regexp.MustCompile(`^[a-z_]{1,40}$`)

// refusal names the error as in Resend's documentation: "403_validation_error".
func refusal(res *http.Response) string {
	var answer struct {
		Name string `json:"name"`
	}
	raw, err := io.ReadAll(io.LimitReader(res.Body, 64<<10))
	if err != nil || json.Unmarshal(raw, &answer) != nil || !errorName.MatchString(answer.Name) {
		return fmt.Sprintf("http_%d", res.StatusCode)
	}
	return fmt.Sprintf("%d_%s", res.StatusCode, answer.Name)
}
