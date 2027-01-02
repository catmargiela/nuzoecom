package server_test

import (
	"testing"

	"nuzo/backend/internal/orders"
)

const someID = "00000000-0000-4000-8000-000000000000"

// inviteWith creates an account with these permissions only, and signs in with it.
func (c *client) inviteWith(permissions ...string) *client {
	c.t.Helper()
	password := call[first](c, "POST", teamPath, object{"email": newcomer, "name": "Léa", "permissions": permissions, "password": testPassword}, 200).InitialPassword
	return c.as(newcomer, password, 200)
}

func (c *client) give(access object, wantStatus int) {
	c.t.Helper()
	access["password"] = testPassword
	call[object](c, "PUT", teamPath+"/"+c.member(newcomer).ID+"/access", access, wantStatus)
}

func TestEachPermissionOpensItsOwnPart(t *testing.T) {
	// One address per part, with its answer once it is open.
	parts := map[string]map[string]int{
		"orders":    {"GET /api/admin/orders": 200, "GET /api/admin/orders/export.csv": 0, "GET /api/admin/failed-checkouts": 200, "GET /api/admin/emails": 200, "PUT /api/admin/orders/" + someID + "/note": 0},
		"products":  {"GET /api/admin/products": 200, "GET /api/admin/collections": 200, "GET /api/admin/inventory": 200, "GET /api/admin/reviews": 200, "POST /api/admin/files": 0, "POST /api/admin/inventory/adjustments": 0, "POST /api/admin/inventory/import": 0, "GET /api/admin/inventory/export.csv": 0, "POST /api/admin/products/import": 0, "GET /api/admin/products/export.csv": 0},
		"customers": {"GET /api/admin/customers": 200, "GET /api/admin/messages": 200, "GET /api/admin/customers/export.csv": 0, "PUT /api/admin/customers/note": 0},
		"discounts": {"GET /api/admin/discounts": 200, "POST /api/admin/discounts": 0},
		"analytics": {"GET /api/admin/analytics": 200},
		"settings":  {"GET /api/admin/settings": 200, "PUT /api/admin/settings": 0},
		// Never open to anyone but an owner.
		"": {"GET /api/admin/staff": 0, "POST /api/admin/staff": 0, "PUT /api/admin/staff/" + someID + "/access": 0, "PUT /api/admin/staff/" + someID + "/disabled": 0, "POST /api/admin/staff/" + someID + "/reset": 0},
	}
	c := newClient(t)
	c.login()
	lea := c.inviteWith("settings")
	for given := range parts {
		if given == "" {
			continue
		}
		c.give(object{"permissions": []string{given}}, 204)
		call[object](lea, "GET", "/api/admin/session", nil, 200)
		for part, addresses := range parts {
			for address, answer := range addresses {
				method, path := splitAddress(address)
				if part != given {
					if got := call[failure](lea, method, path, nil, 403); got.Error.Code != "forbidden" {
						t.Errorf("%s with only %q: %s", address, given, got.Error.Code)
					}
				} else if answer != 0 {
					call[object](lea, method, path, nil, answer)
				}
			}
		}
	}
}

func splitAddress(address string) (method, path string) {
	for i, char := range address {
		if char == ' ' {
			return address[:i], address[i+1:]
		}
	}
	return "", address
}

func TestRefundsNeedTheirOwnPermission(t *testing.T) {
	c := newClient(t)
	c.login()
	lea := c.inviteWith("orders")
	refunds := "/api/admin/orders/" + someID + "/refunds"
	for _, path := range []string{refunds, refunds + "/" + someID + "/check", refunds + "/" + someID + "/send", refunds + "/" + someID + "/abandon"} {
		call[failure](lea, "POST", path, object{}, 403)
	}
	// The same address, written differently.
	call[failure](lea, "POST", "/api/admin/orders/"+someID+"/%72efunds", object{}, 403)
	c.give(object{"permissions": []string{"orders", "refunds"}}, 204)
	if got := call[failure](lea, "POST", refunds, object{"id": someID, "amountCents": 100, "note": ""}, 404); got.Error.Code != "not_found" {
		t.Errorf("with the permission: %s", got.Error.Code)
	}
}

func TestOverviewHidesTheRest(t *testing.T) {
	c := newClient(t)
	c.login()
	c.exec(`INSERT INTO failed_checkouts (stripe_session_id, reason) VALUES ('cs_1', 'test')`)
	if got := call[orders.Overview](c, "GET", "/api/admin/overview", nil, 200); got.FailedCheckouts != 1 || len(got.Days) != 30 {
		t.Fatalf("for an owner: %+v", got)
	}
	lea := c.inviteWith("products")
	if got := call[orders.Overview](lea, "GET", "/api/admin/overview", nil, 200); got.FailedCheckouts != 0 || len(got.Days) != 0 {
		t.Errorf("for someone in charge of products: %+v", got)
	}
}

func TestCustomersStayPrivateInOtherParts(t *testing.T) {
	c := newClient(t)
	c.login()
	c.exec(`INSERT INTO emails (kind, to_address, subject, body, status) VALUES
		('support_reply', 'camille@example.test', 'Re', 'quoted', 'failed'), ('order_status', 'camille@example.test', 'Shipped', 'x', 'failed')`)
	c.exec(`INSERT INTO product_reviews (product_slug, account_email, author_name, rating, body) VALUES ('le-halo', 'camille@example.test', 'C. D.', 5, 'Bien')`)
	type emails struct {
		Total int
		Items []struct{ ID, Kind string }
	}
	type found struct {
		Total int
		Items []struct{ AccountEmail string }
	}
	var reply string
	for _, email := range call[emails](c, "GET", "/api/admin/emails", nil, 200).Items {
		if email.Kind == "support_reply" {
			reply = email.ID
		}
	}
	if got := call[found](c, "GET", "/api/admin/reviews?q=camille@", nil, 200); reply == "" || got.Total != 1 || got.Items[0].AccountEmail == "" {
		t.Fatalf("for an owner: reply %q, reviews %+v", reply, got)
	}
	lea := c.inviteWith("orders", "products")
	if got := call[emails](lea, "GET", "/api/admin/emails", nil, 200); got.Total != 1 || got.Items[0].Kind != "order_status" {
		t.Errorf("e-mails: %+v", got)
	}
	call[failure](lea, "POST", "/api/admin/emails/"+reply+"/resend", nil, 409)
	if got := call[orders.Overview](lea, "GET", "/api/admin/overview", nil, 200); got.FailedEmails != 1 {
		t.Errorf("%d failed e-mails, want 1", got.FailedEmails)
	}
	if got := call[found](lea, "GET", "/api/admin/reviews?q=camille@", nil, 200); got.Total != 0 {
		t.Error("an address can be searched")
	}
	if got := call[found](lea, "GET", "/api/admin/reviews", nil, 200); got.Total != 1 || got.Items[0].AccountEmail != "" {
		t.Errorf("reviews: %+v", got)
	}
}

func TestAccessIsChecked(t *testing.T) {
	c := newClient(t)
	c.login()
	lea := c.inviteWith("analytics", "orders")
	for _, wrong := range []object{{}, {"permissions": []string{"everything"}}, {"permissions": []string{"refunds"}}} {
		c.give(wrong, 422)
	}
	if member := c.member(newcomer); member.Owner || len(member.Permissions) != 2 {
		t.Errorf("changed by a refused request: %+v", member)
	}
	me := c.member(testEmail)
	if !me.Owner {
		t.Fatal("an account of the command line must be an owner")
	}
	call[failure](c, "PUT", teamPath+"/"+me.ID+"/access", object{"permissions": []string{"orders"}, "password": testPassword}, 409)
	c.give(object{"owner": true}, 204)
	call[[]object](lea, "GET", teamPath, nil, 200)
	c.give(object{"permissions": []string{"orders"}}, 204)
	call[failure](lea, "GET", teamPath, nil, 403)
}
