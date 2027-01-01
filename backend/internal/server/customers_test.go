package server_test

import (
	"net/url"
	"strings"
	"testing"

	"nuzo/backend/internal/customers"
	"nuzo/backend/internal/orders"
	"nuzo/backend/internal/reviews"
	"nuzo/backend/internal/support"
	"nuzo/backend/internal/web"
)

const (
	messageID   = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"
	messagePath = "/api/admin/messages/" + messageID
)

func (c *client) exec(sql string) {
	c.t.Helper()
	_, err := c.pool.Exec(c.t.Context(), sql)
	must(c.t, err)
}

// addPeople adds, next to Camille's order, a guest order, an account that never ordered, a message and a review.
func (c *client) addPeople() {
	c.t.Helper()
	c.addOrder()
	c.exec(`
		INSERT INTO orders (id, stripe_session_id, email, customer_name, shipping_line1, shipping_postal_code, shipping_city, shipping_country,
			subtotal_cents, shipping_cents, total_cents, currency, created_at)
		VALUES ('22222222-2222-4222-8222-222222222222', 'cs_2', 'Alix@Example.test', 'Alix Martin', '2 rue', '75001', 'Paris', 'FR', 1000, 0, 1000, 'eur', now() - interval '3 days'),
		       ('33333333-3333-4333-8333-333333333333', 'cs_3', 'camille@example.test', 'Camille D', '2 rue', '75001', 'Paris', 'FR', 2000, 0, 2000, 'eur', now() - interval '40 days');
		INSERT INTO customers (email, first_name, last_name, birth_date) VALUES ('camille@example.test', 'Camille', 'Durand', '1990-05-01'), ('new@example.test', NULL, NULL, NULL);
		INSERT INTO account_snapshots (account_email, cart) VALUES ('camille@example.test', '[{"slug":"le-halo","colorId":"rose","quantity":2}, {"slug":3}, "x"]');
		INSERT INTO wishlist_items (account_email, product_slug) VALUES ('camille@example.test', 'gone');
		INSERT INTO loyalty_entries (account_email, points, reason, expires_at) VALUES ('camille@example.test', -10, 'reward_used', now() - interval '1 hour');
		INSERT INTO support_requests (id, account_email, order_number, subject, message)
		VALUES ('` + messageID + `', 'camille@example.test', (SELECT number FROM orders WHERE stripe_session_id = 'cs_1'), 'Une commande', 'Où est mon colis ?');
		INSERT INTO product_reviews (product_slug, account_email, author_name, rating, body) VALUES ('le-halo', 'camille@example.test', 'Camille D.', 2, 'Trop petit');`)
}

func detail(email string) string {
	return "/api/admin/customers/detail?email=" + url.QueryEscape(email)
}

func TestCustomers(t *testing.T) {
	c := newClient(t)
	c.addPeople()
	call[failure](c, "GET", "/api/admin/customers", nil, 401)
	call[failure](c, "GET", detail("camille@example.test"), nil, 401)
	c.login()
	list := func(query string) web.List[customers.Row] {
		t.Helper()
		return call[web.List[customers.Row]](c, "GET", "/api/admin/customers?"+query, nil, 200)
	}
	for query, want := range map[string]int{"": 3, "segment=account": 2, "segment=guest": 1, "segment=returning": 1, "segment=never": 1, "q=durand": 1, "q=ALIX": 1, "q=%25": 0} {
		if got := list(query); got.Total != want || len(got.Items) != want {
			t.Errorf("%q: %d customers, want %d", query, got.Total, want)
		}
	}
	call[failure](c, "GET", "/api/admin/customers?segment=x", nil, 400)
	call[orders.Refund](c, "POST", path+"/refunds", object{"id": refundA, "amountCents": 1000}, 200)
	if got := list("q=camille").Items[0]; got.Name != "Camille Durand" || !got.HasAccount || got.OrderCount != 2 || got.SpentCents != 5470+2000-1000 {
		t.Errorf("unexpected row: %+v", got)
	}

	got := call[customers.Customer](c, "GET", detail(" Camille@example.test"), nil, 200)
	if *got.BirthDate != "1990-05-01" || *got.Phone != "+33 6 12 34 56 78" || got.PasswordConfirmed != nil || got.Points != -51 {
		t.Errorf("unexpected profile: %+v", got)
	}
	if len(got.Orders) != 2 || got.Orders[0].Guest || !got.Orders[1].Guest || len(got.Messages) != 1 || len(got.Reviews) != 1 || len(got.Favourites) != 1 {
		t.Errorf("unexpected lists: %+v", got)
	}
	if len(got.Cart) != 1 || got.Cart[0].Slug != "le-halo" || got.Cart[0].Quantity != 2 {
		t.Errorf("unexpected cart: %+v", got.Cart)
	}
	if guest := call[customers.Customer](c, "GET", detail("alix@example.test"), nil, 200); guest.HasAccount || guest.Name != "Alix Martin" || len(guest.Orders) != 1 || guest.Cart == nil {
		t.Errorf("unexpected guest: %+v", guest)
	}
	call[failure](c, "GET", detail("nobody@example.test"), nil, 404)
}

func TestCustomerNote(t *testing.T) {
	c := newClient(t)
	c.addPeople()
	c.login()
	const notes = "/api/admin/customers/note"
	if got := call[customers.Customer](c, "PUT", notes, object{"email": "alix@example.test", "note": " VIP "}, 200); got.Note != "VIP" {
		t.Errorf("note %q", got.Note)
	}
	if got := call[customers.Customer](c, "PUT", notes, object{"email": "alix@example.test", "note": ""}, 200); got.Note != "" {
		t.Errorf("note %q, want none", got.Note)
	}
	call[failure](c, "PUT", notes, object{"email": "alix@example.test", "note": strings.Repeat("é", 2001)}, 422)
	call[failure](c, "PUT", notes, object{"email": "nobody@example.test", "note": "x"}, 404)
}

func TestMessageIsAnsweredOnce(t *testing.T) {
	c := newClient(t)
	c.addPeople()
	call[failure](c, "POST", messagePath+"/reply", object{"reply": "Bonjour"}, 401)
	c.login()
	if got := call[orders.Overview](c, "GET", "/api/admin/overview", nil, 200).OpenMessages; got != 1 {
		t.Errorf("%d open messages, want 1", got)
	}
	call[failure](c, "POST", messagePath+"/reply", object{"reply": " "}, 422)
	got := call[support.Message](c, "POST", messagePath+"/reply", object{"reply": "Il arrive demain."}, 200)
	if got.Status != "answered" || *got.Reply != "Il arrive demain." || got.RepliedAt == nil || *got.OrderID != orderID {
		t.Errorf("unexpected message: %+v", got)
	}
	call[failure](c, "POST", messagePath+"/reply", object{"reply": "Encore"}, 409)
	must(t, c.outbox.DeliverPending(t.Context()))
	if len(c.sender.sent) != 1 {
		t.Fatalf("%d e-mails, want 1", len(c.sender.sent))
	}
	sent := c.sender.sent[0]
	if sent.To != "camille@example.test" || !strings.Contains(sent.Body, "Il arrive demain.") || !strings.Contains(sent.Body, "https://shop.example.test/compte/contact") || !strings.Contains(sent.Body, "Où est mon colis ?") {
		t.Errorf("unexpected e-mail: %+v", sent)
	}
	call[failure](c, "GET", "/api/admin/messages/"+orderID, nil, 404)
}

func TestTwoMessagesAboutOneOrder(t *testing.T) {
	c := newClient(t)
	c.addPeople()
	c.exec(`INSERT INTO support_requests (id, account_email, order_number, subject, message)
		SELECT 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', account_email, order_number, subject, 'Encore moi' FROM support_requests`)
	c.login()
	call[support.Message](c, "POST", messagePath+"/reply", object{"reply": "Il arrive."}, 200)
	call[support.Message](c, "POST", "/api/admin/messages/dddddddd-dddd-4ddd-8ddd-dddddddddddd/reply", object{"reply": "Demain."}, 200)
	must(t, c.outbox.DeliverPending(t.Context()))
	if len(c.sender.sent) != 2 {
		t.Errorf("%d e-mails, want 2", len(c.sender.sent))
	}
}

// An address typed by a stranger must not replace what the account gave.
func TestGuestOrderDoesNotChangeTheCustomer(t *testing.T) {
	c := newClient(t)
	c.addPeople()
	c.exec(`DELETE FROM customers;
		INSERT INTO orders (id, stripe_session_id, email, customer_name, phone, shipping_line1, shipping_postal_code, shipping_city, shipping_country, subtotal_cents, shipping_cents, total_cents, currency)
		VALUES ('44444444-4444-4444-8444-444444444444', 'cs_4', 'camille@example.test', 'Quelqu’un', '+33700000000', '2 rue', '75001', 'Paris', 'FR', 1, 0, 1, 'eur')`)
	c.login()
	if got := call[customers.Customer](c, "GET", detail("camille@example.test"), nil, 200); got.Name != "Camille Durand" || *got.Phone != "+33 6 12 34 56 78" {
		t.Errorf("name %q, phone %q", got.Name, *got.Phone)
	}
}

func TestMessageCloseAndReopen(t *testing.T) {
	c := newClient(t)
	c.addPeople()
	c.login()
	set := func(closed bool, want string) {
		t.Helper()
		if got := call[support.Message](c, "PUT", messagePath+"/closed", object{"closed": closed}, 200).Status; got != want {
			t.Errorf("closed=%v: status %q, want %q", closed, got, want)
		}
	}
	set(true, "closed")
	call[failure](c, "POST", messagePath+"/reply", object{"reply": "Bonjour"}, 409)
	set(false, "open")
	call[support.Message](c, "POST", messagePath+"/reply", object{"reply": "Bonjour"}, 200)
	set(false, "answered")
	set(true, "closed")
	set(false, "answered")
	for query, want := range map[string]int{"": 1, "status=open": 0, "status=answered": 1, "q=colis": 1, "q=autre": 0} {
		if got := call[web.List[support.Message]](c, "GET", "/api/admin/messages?"+query, nil, 200); got.Total != want || len(got.Items) != want {
			t.Errorf("%q: %d messages, want %d", query, got.Total, want)
		}
	}
	call[failure](c, "GET", "/api/admin/messages?status=x", nil, 400)
}

func TestReviewsCanBeHidden(t *testing.T) {
	c := newClient(t)
	c.addPeople()
	_, err := c.pool.Exec(t.Context(), `DELETE FROM products`) // a review outlives its product
	must(t, err)
	call[failure](c, "GET", "/api/admin/reviews", nil, 401)
	c.login()
	list := func(query string) web.List[reviews.Review] {
		t.Helper()
		return call[web.List[reviews.Review]](c, "GET", "/api/admin/reviews?"+query, nil, 200)
	}
	if all := list("q=petit"); all.Total != 1 || all.Items[0].ProductTitle != "le-halo" || all.Items[0].ProductID != nil {
		t.Fatalf("unexpected reviews: %+v", all)
	}
	call[object](c, "PUT", "/api/admin/reviews/1/hidden", object{"hidden": true}, 204)
	if list("status=visible").Total != 0 || list("status=hidden").Total != 1 || list("status=low").Total != 1 {
		t.Error("the review is not hidden")
	}
	call[object](c, "PUT", "/api/admin/reviews/1/hidden", object{"hidden": false}, 204)
	if list("status=visible").Total != 1 {
		t.Error("the review is still hidden")
	}
	for _, id := range []string{"99", "abc", "99999999999"} {
		call[failure](c, "PUT", "/api/admin/reviews/"+id+"/hidden", object{"hidden": true}, 404)
	}
}

func TestAnalytics(t *testing.T) {
	c := newClient(t)
	c.addPeople()
	c.login()
	report := func(days string) orders.Analytics {
		t.Helper()
		return call[orders.Analytics](c, "GET", "/api/admin/analytics?days="+days, nil, 200)
	}
	total := func(a orders.Analytics) (cents int) {
		for _, day := range a.Days {
			cents += day.SalesCents
		}
		return cents
	}
	// Camille ordered 40 days ago, then today; Alix once, 3 days ago.
	month := report("30")
	if len(month.Days) != 30 || total(month) != 6470 || month.PreviousCents != 2000 || month.PreviousOrders != 1 || month.FirstOrders != 1 || month.ReturningOrders != 1 {
		t.Errorf("unexpected month: %+v", month)
	}
	if len(month.Products) != 1 || month.Products[0].Quantity != 2 || month.Products[0].SalesCents != 4980 {
		t.Errorf("unexpected products: %+v", month.Products)
	}
	if quarter := report("90"); len(quarter.Days) != 90 || total(quarter) != 8470 || quarter.FirstOrders != 2 || quarter.PreviousOrders != 0 {
		t.Errorf("unexpected quarter: %+v", quarter)
	}
	call[orders.Refund](c, "POST", path+"/refunds", object{"id": refundA, "amountCents": 1000}, 200)
	if week := report("7"); len(week.Days) != 7 || total(week) != 5470 || week.RefundedCents != 1000 {
		t.Errorf("unexpected week: %+v", week)
	}
	c.move("paid", "cancelled", 200)
	if got := report("7"); len(got.Products) != 0 || got.ReturningOrders != 0 || got.Days[6].Orders != 0 {
		t.Errorf("cancelled orders are counted: %+v", got)
	}
	if got := call[customers.Customer](c, "GET", detail("camille@example.test"), nil, 200); got.OrderCount != 2 || got.KeptOrders != 1 || got.SpentCents != 2000 {
		t.Errorf("cancelled orders are counted: %+v", got.Row)
	}
	call[failure](c, "GET", "/api/admin/analytics?days=12", nil, 400)
}
