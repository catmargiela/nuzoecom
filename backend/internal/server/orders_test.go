package server_test

import (
	"cmp"
	"context"
	"errors"
	"io"
	"slices"
	"strings"
	"sync"
	"testing"

	"nuzo/backend/internal/mail"
	"nuzo/backend/internal/orders"
	"nuzo/backend/internal/payments"
)

// fakeStripe remembers refunds by our id. fail makes the next creation fail; when lost is
// set the refund is made all the same, as when the answer never arrives.
type fakeStripe struct {
	mu      sync.Mutex
	refunds map[string]payments.Refund
	calls   int
	fail    error
	lost    bool
	// status of new refunds; succeeded when empty.
	status string
}

func (f *fakeStripe) CreateRefund(_ context.Context, id, _ string, _ int) (payments.Refund, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.calls++
	err := f.fail
	f.fail = nil
	if err != nil && !f.lost {
		return payments.Refund{}, err
	}
	f.refunds[id] = payments.Refund{ID: "re_" + id, Status: cmp.Or(f.status, "succeeded")}
	return f.refunds[id], err
}

func (f *fakeStripe) FindRefund(_ context.Context, id, _ string) (*payments.Refund, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if refund, ok := f.refunds[id]; ok {
		return &refund, nil
	}
	return nil, nil
}

type fakeSender struct {
	sent []mail.Message
	fail error
	// before runs as an e-mail is about to leave.
	before func()
}

func (f *fakeSender) Send(_ context.Context, message mail.Message) error {
	if f.before != nil {
		f.before()
	}
	if f.fail != nil {
		return f.fail
	}
	f.sent = append(f.sent, message)
	return nil
}

const (
	orderID = "11111111-1111-4111-8111-111111111111"
	path    = "/api/admin/orders/" + orderID
	haloID  = "22222222-2222-4222-8222-222222222222"
	refundA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
	refundB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
)

// addOrder stores a paid order of 54,70 €: two mirrors, 24 points earned, 100 spent.
func (c *client) addOrder() {
	c.t.Helper()
	_, err := c.pool.Exec(c.t.Context(), `
		INSERT INTO orders (id, stripe_session_id, stripe_payment_intent_id, account_email, email, customer_name, phone, shipping_line1,
			shipping_postal_code, shipping_city, shipping_country, subtotal_cents, shipping_cents, total_cents, currency)
		VALUES ('`+orderID+`', 'cs_1', 'pi_1', 'camille@example.test', 'camille@example.test', 'Camille Durand', '+33 6 12 34 56 78', '=1+1 rue',
			'06000', 'Nice', 'FR', 4980, 490, 5470, 'eur');
		INSERT INTO products (id, handle, title, options) VALUES ('`+haloID+`', 'le-halo', 'Le Halo', '[{"name":"Couleur","values":[{"name":"Rose","code":"rose","hex":""}]}]');
		INSERT INTO product_variants (id, product_id, position, option_values, price_cents, stock) VALUES ('`+haloID+`', '`+haloID+`', 0, '{Rose}', 2490, 3);
		INSERT INTO order_items (order_id, product_slug, color_id, name, unit_cents, quantity, variant_id, stock_taken)
			VALUES ('`+orderID+`', 'le-halo', 'rose', 'Le Halo', 2490, 2, '`+haloID+`', true);
		INSERT INTO order_events (order_id, status) VALUES ('`+orderID+`', 'paid');
		INSERT INTO loyalty_entries (account_email, points, reason, order_id) VALUES
			('camille@example.test', 49, 'order', '`+orderID+`'), ('camille@example.test', -100, 'reward_used', '`+orderID+`');`)
	must(c.t, err)
}

func (c *client) count(sql string) (n int) {
	c.t.Helper()
	must(c.t, c.pool.QueryRow(c.t.Context(), sql).Scan(&n))
	return n
}

func (c *client) move(from, to string, status int) {
	c.t.Helper()
	call[object](c, "POST", path+"/status", object{"from": from, "to": to, "trackingNumber": "6A123", "carrier": "Colissimo"}, status)
}

const (
	stock  = `SELECT stock FROM product_variants WHERE id = '` + haloID + `'`
	points = `SELECT coalesce(sum(points), 0)::int FROM loyalty_entries`
)

func TestOrderShippingAndReturn(t *testing.T) {
	c := newClient(t)
	c.addOrder()
	call[failure](c, "GET", path, nil, 401)
	c.login()
	c.move("paid", "delivered", 422)
	c.move("paid", "processing", 200)
	c.move("paid", "processing", 409)
	call[failure](c, "POST", path+"/status", object{"from": "processing", "to": "shipped"}, 422) // no tracking
	c.move("processing", "shipped", 200)
	c.move("shipped", "return_requested", 200)
	c.move("return_requested", "returned", 200)
	if got := c.count(stock); got != 5 {
		t.Errorf("stock %d, want 5", got)
	}
	if got := c.count(`SELECT count(*)::int FROM inventory_adjustments WHERE reason = 'order_returned' AND delta = 2 AND stock_after = 5 AND staff_email = '` + testEmail + `'`); got != 1 {
		t.Errorf("%d movements logged, want 1", got)
	}
	if got := c.count(points); got != -100 { // earned points taken back, spent ones kept
		t.Errorf("points %d, want -100", got)
	}
	order := call[orders.Order](c, "GET", path, nil, 200)
	if order.Status != "returned" || *order.TrackingNumber != "6A123" || len(order.Events) != 5 || *order.Events[1].StaffEmail != testEmail || !slices.Equal(order.NextStatuses, []string{"refunded"}) {
		t.Errorf("unexpected order: %+v", order)
	}
	must(t, c.outbox.DeliverPending(t.Context()))
	if len(c.sender.sent) != 2 || !strings.Contains(c.sender.sent[0].Body, "6A123 (Colissimo)") || !strings.Contains(c.sender.sent[0].Body, "https://shop.example.test/compte/commandes/"+orderID) {
		t.Errorf("unexpected e-mails: %+v", c.sender.sent)
	}
}

func TestCancelThenRefund(t *testing.T) {
	c := newClient(t)
	c.addOrder()
	c.login()
	c.move("paid", "cancelled", 200)
	if got := c.count(points); got != 0 {
		t.Errorf("points %d, want 0", got)
	}
	c.move("cancelled", "refunded", 422) // no money was given back

	refund := func(id string, amount, status int) object {
		t.Helper()
		return call[object](c, "POST", path+"/refunds", object{"id": id, "amountCents": amount}, status)
	}
	refund(refundA, 5471, 422)
	refund(refundA, 0, 422)
	refund(refundA, 5000, 200)
	refund(refundA, 5000, 200) // the same request again
	refund(refundA, 400, 409)
	refund(refundB, 471, 422)
	if order := call[orders.Order](c, "GET", path, nil, 200); order.RefundableCents != 470 || order.Status != "cancelled" {
		t.Errorf("after a partial refund: %+v", order)
	}
	refund(refundB, 470, 200)
	order := call[orders.Order](c, "GET", path, nil, 200)
	if order.Status != "refunded" || order.RefundableCents != 0 || c.stripe.calls != 2 {
		t.Errorf("after a full refund: status %s, left %d, %d calls", order.Status, order.RefundableCents, c.stripe.calls)
	}
	if got := c.count(stock); got != 5 {
		t.Errorf("stock %d, want 5", got)
	}
}

func TestRefundWithoutAnswerIsNotDoubled(t *testing.T) {
	c := newClient(t)
	c.addOrder()
	c.login()
	c.stripe.fail, c.stripe.lost = errors.New("timeout"), true
	body := object{"id": refundA, "amountCents": 2000}
	call[failure](c, "POST", path+"/refunds", body, 502)
	// Nothing else can be refunded while the outcome is unknown.
	call[failure](c, "POST", path+"/refunds", object{"id": refundB, "amountCents": 1}, 409)
	got := call[orders.Refund](c, "POST", path+"/refunds/"+refundA+"/check", nil, 200)
	if got.Status != "succeeded" || c.stripe.calls != 1 {
		t.Errorf("status %s after %d calls", got.Status, c.stripe.calls)
	}
}

func TestRejectedRefundFreesTheAmount(t *testing.T) {
	c := newClient(t)
	c.addOrder()
	c.login()
	c.stripe.fail = &payments.RejectedError{Code: "charge_disputed"}
	got := call[orders.Refund](c, "POST", path+"/refunds", object{"id": refundA, "amountCents": 5470}, 200)
	if got.Status != "failed" || got.ErrorCode != "charge_disputed" {
		t.Errorf("unexpected refund: %+v", got)
	}
	call[orders.Refund](c, "POST", path+"/refunds", object{"id": refundB, "amountCents": 5470}, 200)
}

func TestConcurrentRefundsStayWithinTheTotal(t *testing.T) {
	c := newClient(t)
	c.addOrder()
	store := orders.Store{Pool: c.pool, Outbox: c.outbox, Payments: c.stripe}
	var wait sync.WaitGroup
	for _, digit := range "12345678" {
		wait.Go(func() {
			id := strings.ReplaceAll(refundA, "a", string(digit))
			_, _ = store.Refund(t.Context(), orderID, orders.RefundInput{ID: id, AmountCents: 2000}, testEmail) // most are refused
		})
	}
	wait.Wait()
	// The second is refused when it comes while the first is still at Stripe.
	if got := c.count(`SELECT count(*) FROM refunds WHERE status = 'succeeded'`); got < 1 || got > 2 || got != c.stripe.calls {
		t.Errorf("%d refunds of 20 € on 54,70 € in %d calls, want 1 or 2", got, c.stripe.calls)
	}
}

func TestOrderListNoteAndExport(t *testing.T) {
	c := newClient(t)
	c.addOrder()
	c.login()
	for query, want := range map[string]int{"": 1, "?q=1": 1, "?q=%231": 1, "?q=2": 0, "?q=durand": 1, "?status=paid,processing": 1, "?status=shipped": 0} {
		if got := call[struct{ Total int }](c, "GET", "/api/admin/orders"+query, nil, 200); got.Total != want {
			t.Errorf("%q: %d, want %d", query, got.Total, want)
		}
	}
	call[failure](c, "GET", "/api/admin/orders?status=nope", nil, 400)
	if got := call[orders.Order](c, "PUT", path+"/note", object{"note": " fragile "}, 200); *got.AdminNote != "fragile" {
		t.Errorf("note %q", *got.AdminNote)
	}
	res, err := c.http.Get(c.base + "/api/admin/orders/export.csv")
	must(t, err)
	defer res.Body.Close()
	csv, err := io.ReadAll(res.Body)
	must(t, err)
	for _, want := range []string{"\uFEFF\"Numéro\";", `"'=1+1 rue"`, `"=""+33612345678"""`, `"54,70"`, `"Payée"`} {
		if !strings.Contains(string(csv), want) {
			t.Errorf("export lacks %q:\n%s", want, csv)
		}
	}
}

func TestFailedEmailWaitsThenIsResent(t *testing.T) {
	c := newClient(t)
	c.addOrder()
	c.login()
	c.sender.fail = errors.New("camille@example.test refused")
	c.move("paid", "cancelled", 200)
	must(t, c.outbox.DeliverPending(t.Context()))
	must(t, c.outbox.DeliverPending(t.Context())) // too early for a second attempt
	emails := call[struct{ Items []mail.Email }](c, "GET", "/api/admin/emails", nil, 200).Items
	if len(emails) != 1 || emails[0].Status != "pending" || emails[0].Attempts != 1 || *emails[0].LastError != "unknown" {
		t.Fatalf("unexpected outbox: %+v", emails)
	}
	resend := "/api/admin/emails/" + emails[0].ID + "/resend"
	call[failure](c, "POST", resend, nil, 502)
	c.sender.fail = nil
	call[object](c, "POST", resend, nil, 204)
	call[failure](c, "POST", resend, nil, 409)
	if len(c.sender.sent) != 1 {
		t.Errorf("%d e-mails sent, want 1", len(c.sender.sent))
	}
}

func TestRefundThatNeverLeft(t *testing.T) {
	c := newClient(t)
	c.addOrder()
	c.login()
	c.stripe.fail = errors.New("unreachable")
	call[failure](c, "POST", path+"/refunds", object{"id": refundA, "amountCents": 2000}, 502)
	action := func(name string, status int) orders.Refund {
		t.Helper()
		return call[orders.Refund](c, "POST", path+"/refunds/"+refundA+"/"+name, object{}, status)
	}
	if got := action("check", 200); got.Status != "requested" || c.stripe.calls != 1 {
		t.Errorf("checking sent money: %s, %d calls", got.Status, c.stripe.calls)
	}
	action("abandon", 409) // too early: it could still be on its way
	_, err := c.pool.Exec(t.Context(), `UPDATE refunds SET updated_at = now() - interval '11 minutes'`)
	must(t, err)
	if got := action("abandon", 200); got.Status != "failed" || got.ErrorCode != "abandoned" {
		t.Errorf("unexpected refund: %+v", got)
	}
	if got := action("send", 200); got.Status != "failed" || c.stripe.calls != 1 {
		t.Errorf("an abandoned refund was sent: %+v", got)
	}
	call[orders.Refund](c, "POST", path+"/refunds", object{"id": refundB, "amountCents": 5470}, 200)
}

func TestSendAgain(t *testing.T) {
	c := newClient(t)
	c.addOrder()
	c.login()
	c.stripe.fail = errors.New("unreachable")
	call[failure](c, "POST", path+"/refunds", object{"id": refundA, "amountCents": 2000}, 502)
	for range 2 {
		if got := call[orders.Refund](c, "POST", path+"/refunds/"+refundA+"/send", nil, 200); got.Status != "succeeded" || c.stripe.calls != 2 {
			t.Errorf("%s after %d calls", got.Status, c.stripe.calls)
		}
	}
}

func TestOrderIsRefundedOnlyOnceSettled(t *testing.T) {
	c := newClient(t)
	c.addOrder()
	c.login()
	c.move("paid", "cancelled", 200)
	c.stripe.status = "processing"
	call[orders.Refund](c, "POST", path+"/refunds", object{"id": refundA, "amountCents": 5470}, 200)
	status := func() string { return call[orders.Order](c, "GET", path, nil, 200).Status }
	if got := status(); got != "cancelled" {
		t.Errorf("status %s while Stripe is still working", got)
	}
	c.move("cancelled", "refunded", 422)
	store := orders.Store{Pool: c.pool, Outbox: c.outbox, Payments: c.stripe}
	c.stripe.refunds[refundA] = payments.Refund{ID: "re_1", Status: "succeeded"}
	must(t, store.CheckProcessing(t.Context()))
	if got := status(); got != "refunded" {
		t.Errorf("status %s once settled", got)
	}
}

func TestPartialRefundCanBeConfirmed(t *testing.T) {
	c := newClient(t)
	c.addOrder()
	c.login()
	c.move("paid", "cancelled", 200)
	call[orders.Refund](c, "POST", path+"/refunds", object{"id": refundA, "amountCents": 1}, 200)
	c.move("cancelled", "refunded", 422)
	call[object](c, "POST", path+"/status", object{"from": "cancelled", "to": "refunded", "confirmRefunded": true}, 200)
}

func TestStoppingDoesNotUseUpAttempts(t *testing.T) {
	c := newClient(t)
	_, err := c.pool.Exec(t.Context(), `INSERT INTO emails (kind, to_address, subject, body, attempts)
		SELECT 'order_status', 'a@example.test', 's', 'b', 2 FROM generate_series(1, 3)`)
	must(t, err)
	ctx, stop := context.WithCancel(t.Context())
	c.sender.fail = context.Canceled
	c.sender.before = stop
	if err := c.outbox.DeliverPending(ctx); !errors.Is(err, context.Canceled) {
		t.Errorf("got %v", err)
	}
	if got := c.count(`SELECT count(*) FROM emails WHERE status = 'pending' AND attempts = 2 AND claimed_at IS NULL`); got != 3 {
		t.Errorf("%d e-mails untouched, want 3", got)
	}
}

func TestOverview(t *testing.T) {
	c := newClient(t)
	c.addOrder()
	c.login()
	overview := func() orders.Overview {
		t.Helper()
		return call[orders.Overview](c, "GET", "/api/admin/overview", nil, 200)
	}
	today := func(o orders.Overview) orders.Day { return o.Days[len(o.Days)-1] }
	got := overview()
	if len(got.Days) != 30 || today(got).Orders != 1 || today(got).SalesCents != 5470 || got.ToPrepare != 1 {
		t.Errorf("unexpected overview: %+v", got)
	}
	call[orders.Refund](c, "POST", path+"/refunds", object{"id": refundA, "amountCents": 1000}, 200)
	if got := today(overview()).SalesCents; got != 4470 {
		t.Errorf("sales %d after a refund, want 4470", got)
	}
	c.move("paid", "cancelled", 200)
	if got := overview(); today(got).SalesCents != 0 || got.ToRefund != 1 {
		t.Errorf("after cancelling: %+v", got)
	}
}

func TestUntrackedSaleGivesNothingBack(t *testing.T) {
	c := newClient(t)
	c.addOrder()
	_, err := c.pool.Exec(t.Context(), `UPDATE order_items SET stock_taken = false`)
	must(t, err)
	c.login()
	c.move("paid", "cancelled", 200)
	if got := c.count(stock); got != 3 {
		t.Errorf("stock %d, want 3: these units were never taken", got)
	}
}
