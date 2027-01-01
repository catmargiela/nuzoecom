package server_test

import (
	"strings"
	"testing"
	"time"

	"nuzo/backend/internal/discounts"
	"nuzo/backend/internal/settings"
	"nuzo/backend/internal/web"
)

func welcome() discounts.Input {
	return discounts.Input{Code: " bienvenue-10 ", Kind: "percentage", Value: 10, Enabled: true, StartsAt: time.Now().Add(-time.Hour)}
}

func TestDiscountLifecycle(t *testing.T) {
	c := newClient(t)
	const list = "/api/admin/discounts"
	call[failure](c, "GET", list, nil, 401)
	c.login()
	made := call[discounts.Discount](c, "POST", list, welcome(), 201)
	if made.Code != "BIENVENUE-10" || made.Status != "active" {
		t.Errorf("created %+v", made)
	}
	if got := call[failure](c, "POST", list, welcome(), 422); got.Error.Fields["code"] == "" {
		t.Errorf("same code twice: %+v", got)
	}

	// One order is the only use allowed; a cancelled one gives it back.
	c.addOrder()
	_, err := c.pool.Exec(t.Context(), `UPDATE orders SET discount_id = $1, discount_code = 'BIENVENUE-10', discount_cents = 498, total_cents = 4972`, made.ID)
	must(t, err)
	limit, in := 1, made.Input
	in.UsageLimit = &limit
	saved := call[discounts.Discount](c, "PUT", list+"/"+made.ID, in, 200)
	if saved.Status != "used_up" || saved.UsedCount != 1 || saved.SalesCents != 4972 {
		t.Errorf("after one use: %+v", saved)
	}
	call[failure](c, "PUT", list+"/"+made.ID, in, 409) // opened before the last change
	if got := call[web.List[discounts.Discount]](c, "GET", list+"?status=used_up&q=venue", nil, 200); got.Total != 1 || len(got.Items) != 1 {
		t.Errorf("filtered list: %+v", got)
	}
	c.move("paid", "cancelled", 200)
	if got := call[discounts.Discount](c, "GET", list+"/"+made.ID, nil, 200); got.Status != "active" || got.UsedCount != 0 {
		t.Errorf("after the cancellation: %+v", got)
	}

	call[any](c, "DELETE", list+"/"+made.ID, nil, 204)
	call[failure](c, "GET", list+"/"+made.ID, nil, 404)
	if order := call[object](c, "GET", path, nil, 200); order["discountCode"] != "BIENVENUE-10" || order["discountCents"] != 498.0 {
		t.Errorf("the order lost its discount: %v %v", order["discountCode"], order["discountCents"])
	}
}

func TestDiscountStatusAndValidation(t *testing.T) {
	c := newClient(t)
	c.login()
	past, future := time.Now().Add(-time.Minute), time.Now().Add(time.Hour)
	for status, change := range map[string]func(*discounts.Input){
		"scheduled": func(in *discounts.Input) { in.StartsAt = future },
		"expired":   func(in *discounts.Input) { in.EndsAt = &past },
		"disabled":  func(in *discounts.Input) { in.Enabled = false },
		"active":    func(in *discounts.Input) { in.EndsAt = &future },
	} {
		in := welcome()
		in.Code = status
		change(&in)
		if got := call[discounts.Discount](c, "POST", "/api/admin/discounts", in, 201); got.Status != status {
			t.Errorf("status %q, want %q", got.Status, status)
		}
	}
	zero, long := 0, time.Now().Add(-48*time.Hour)
	for field, change := range map[string]func(*discounts.Input){
		"code":             func(in *discounts.Input) { in.Code = "ÉTÉ 2027" },
		"kind":             func(in *discounts.Input) { in.Kind = "gift" },
		"value":            func(in *discounts.Input) { in.Value = 101 },
		"minSubtotalCents": func(in *discounts.Input) { in.MinSubtotalCents = &zero },
		"usageLimit":       func(in *discounts.Input) { in.UsageLimit = &zero },
		"startsAt":         func(in *discounts.Input) { in.StartsAt = time.Time{} },
		"endsAt":           func(in *discounts.Input) { in.EndsAt = &long },
	} {
		in := welcome()
		change(&in)
		if got := call[failure](c, "POST", "/api/admin/discounts", in, 422); got.Error.Fields[field] == "" {
			t.Errorf("%s: %+v", field, got)
		}
	}
}

func TestSettings(t *testing.T) {
	c := newClient(t)
	const address = "/api/admin/settings"
	call[failure](c, "GET", address, nil, 401)
	c.login()
	saved := call[settings.Settings](c, "GET", address, nil, 200)
	if saved.ShippingCents != 490 || len(saved.Announcements) != 3 {
		t.Errorf("first settings: %+v", saved)
	}
	free, in := 6000, saved.Input
	in.ContactEmail, in.ShippingCents, in.FreeShippingFromCents = " Bonjour@Example.test ", 590, &free
	in.Announcements = []string{"  Livraison   offerte dès 60 € ", ""}
	saved = call[settings.Settings](c, "PUT", address, in, 200)
	if saved.ContactEmail != "bonjour@example.test" || *saved.FreeShippingFromCents != free || len(saved.Announcements) != 1 || saved.Announcements[0] != "Livraison offerte dès 60 €" {
		t.Errorf("saved %+v", saved)
	}
	call[failure](c, "PUT", address, in, 409)

	// The customer's e-mails follow the new address.
	c.addOrder()
	c.move("paid", "cancelled", 200)
	must(t, c.outbox.DeliverPending(t.Context()))
	if len(c.sender.sent) != 1 || c.sender.sent[0].ReplyTo != "bonjour@example.test" || !strings.Contains(c.sender.sent[0].Body, "bonjour@example.test") {
		t.Errorf("sent %+v", c.sender.sent)
	}

	for _, address := range []string{"contact@nuzo", "é@nuzo.fr", "contact@nuzô.fr", "contact@nuzo.fr.", ""} {
		in := saved.Input
		in.ContactEmail = address
		if got := call[failure](c, "PUT", "/api/admin/settings", in, 422); got.Error.Fields["contactEmail"] == "" {
			t.Errorf("%q: %+v", address, got)
		}
	}
	for field, change := range map[string]func(*settings.Input){
		"contactEmail":          func(in *settings.Input) { in.ContactEmail = "NUZO <a@example.test>" },
		"shippingCents":         func(in *settings.Input) { in.ShippingCents = -1 },
		"freeShippingFromCents": func(in *settings.Input) { zero := 0; in.FreeShippingFromCents = &zero },
		"deliveryMinDays":       func(in *settings.Input) { in.DeliveryMinDays = 0 },
		"deliveryMaxDays":       func(in *settings.Input) { in.DeliveryMaxDays = 3 },
		"announcements":         func(in *settings.Input) { in.Announcements = []string{strings.Repeat("a", 81)} },
	} {
		in := saved.Input
		change(&in)
		if got := call[failure](c, "PUT", address, in, 422); got.Error.Fields[field] == "" {
			t.Errorf("%s: %+v", field, got)
		}
	}
}
