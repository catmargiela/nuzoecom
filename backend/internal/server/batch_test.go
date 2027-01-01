package server_test

import (
	"io"
	"strings"
	"testing"

	"nuzo/backend/internal/orders"
)

func TestSeveralOrdersAtOnce(t *testing.T) {
	const second, gone = "33333333-3333-4333-8333-333333333333", "44444444-4444-4444-8444-444444444444"
	c := newClient(t)
	c.addOrder()
	c.exec(`INSERT INTO orders (id, stripe_session_id, email, customer_name, shipping_line1, shipping_postal_code, shipping_city, shipping_country,
			subtotal_cents, shipping_cents, total_cents, currency, status)
		VALUES ('` + second + `', 'cs_2', 'lea@example.test', 'Léa', '2 rue', '75001', 'Paris', 'FR', 1000, 0, 1000, 'eur', 'shipped')`)
	call[failure](c, "POST", "/api/admin/orders/prepare", object{"ids": []string{orderID}}, 401)
	c.login()

	slips := call[[]orders.Order](c, "GET", "/api/admin/orders/selection?ids="+second+","+orderID, nil, 200)
	if len(slips) != 2 || slips[0].ID != second || len(slips[1].Items) != 1 || slips[1].Items[0].Quantity != 2 {
		t.Errorf("slips: %+v", slips)
	}
	// Only the one still waiting moves; what has moved on or is gone stops nothing.
	for _, want := range []int{1, 0} {
		if got := call[struct{ Changed int }](c, "POST", "/api/admin/orders/prepare", object{"ids": []string{second, gone, orderID}}, 200); got.Changed != want {
			t.Errorf("changed %d, want %d", got.Changed, want)
		}
	}
	if c.count(`SELECT count(*) FROM orders WHERE id = '`+orderID+`' AND status = 'processing'`) != 1 || c.count(`SELECT count(*) FROM orders WHERE id = '`+second+`' AND status = 'shipped'`) != 1 {
		t.Error("wrong statuses")
	}
	if n := c.count(`SELECT count(*) FROM order_events WHERE status = 'processing' AND staff_email = '` + testEmail + `'`); n != 1 {
		t.Errorf("%d events", n)
	}
	call[failure](c, "GET", "/api/admin/orders/selection?ids="+gone, nil, 404)
	call[failure](c, "GET", "/api/admin/orders/selection?ids=", nil, 400)
	call[failure](c, "POST", "/api/admin/orders/prepare", object{"ids": make([]string, 101)}, 400)
}

func TestCustomerExport(t *testing.T) {
	c := newClient(t)
	c.addOrder()
	c.exec(`INSERT INTO customers (email, first_name) VALUES ('piege@example.test', '=1+1')`)
	c.login()
	read := func(query string) string {
		res, err := c.http.Get(c.base + "/api/admin/customers/export.csv" + query)
		must(t, err)
		defer res.Body.Close()
		body, err := io.ReadAll(res.Body)
		must(t, err)
		return string(body)
	}
	all := read("")
	for _, want := range []string{"\uFEFF\"Nom\";", `"camille@example.test";"Oui"`, `"1";"54,70"`, `"'=1+1"`} {
		if !strings.Contains(all, want) {
			t.Errorf("export lacks %q:\n%s", want, all)
		}
	}
	if only := read("?segment=never"); strings.Contains(only, "camille") || !strings.Contains(only, "piege") {
		t.Errorf("the filter is not followed:\n%s", only)
	}
}
