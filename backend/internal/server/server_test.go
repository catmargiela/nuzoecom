package server_test

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/json"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"

	"github.com/descope/virtualwebauthn"
	"github.com/jackc/pgx/v5/pgxpool"

	"nuzo/backend/internal/catalog"
	"nuzo/backend/internal/config"
	"nuzo/backend/internal/db"
	"nuzo/backend/internal/mail"
	"nuzo/backend/internal/media"
	"nuzo/backend/internal/payments"
	"nuzo/backend/internal/server"
	"nuzo/backend/internal/staff"
)

const (
	testEmail    = "admin@example.test"
	testPassword = "correct horse battery"
	testOrigin   = "https://admin.example.test"
)

type client struct {
	passkey virtualwebauthn.Authenticator
	stripe  *fakeStripe
	sender  *fakeSender
	outbox  *mail.Outbox
	t       *testing.T
	http    *http.Client
	base    string
	pool    *pgxpool.Pool
}

// newClient starts the server on a fresh database, dropped at the end of the test.
func newClient(t *testing.T) *client {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	t.Parallel()
	ctx := context.Background()
	root, err := pgxpool.New(ctx, url)
	must(t, err)
	name := "nuzo_test_" + strings.ToLower(rand.Text())
	_, err = root.Exec(ctx, "CREATE DATABASE "+name)
	must(t, err)
	cfg, err := pgxpool.ParseConfig(url)
	must(t, err)
	cfg.ConnConfig.Database = name
	cfg.MaxConns = 5
	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	must(t, err)
	t.Cleanup(func() {
		pool.Close()
		if _, err := root.Exec(ctx, "DROP DATABASE "+name); err != nil {
			t.Errorf("test database not dropped: %v", err)
		}
		root.Close()
	})
	_, err = db.Migrate(ctx, pool)
	must(t, err)
	must(t, staff.Store{Pool: pool}.SaveUser(ctx, testEmail, "Admin", testPassword))

	passkeys, err := staff.NewPasskeys([]string{testOrigin})
	must(t, err)
	stripe, sender := &fakeStripe{refunds: map[string]payments.Refund{}}, &fakeSender{}
	outbox := mail.NewOutbox(pool, sender)
	srv := httptest.NewServer(server.New(config.Config{MediaDir: t.TempDir(), SiteURL: "https://shop.example.test"}, pool, server.Services{Payments: stripe, Outbox: outbox, Passkeys: passkeys}))
	t.Cleanup(srv.Close)
	jar, err := cookiejar.New(nil)
	must(t, err)
	return &client{passkey: virtualwebauthn.NewAuthenticator(), stripe: stripe, sender: sender, outbox: outbox, t: t, http: &http.Client{Jar: jar}, base: srv.URL, pool: pool}
}

func must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}

// call sends body as JSON, checks the status and decodes the answer.
func call[T any](c *client, method, path string, body any, wantStatus int) T {
	c.t.Helper()
	payload, err := json.Marshal(body)
	must(c.t, err)
	req, err := http.NewRequest(method, c.base+path, bytes.NewReader(payload))
	must(c.t, err)
	return send[T](c, req, wantStatus)
}

func send[T any](c *client, req *http.Request, wantStatus int) T {
	c.t.Helper()
	res, err := c.http.Do(req)
	must(c.t, err)
	defer res.Body.Close()
	raw, err := io.ReadAll(res.Body)
	must(c.t, err)
	if res.StatusCode != wantStatus {
		c.t.Fatalf("%s %s: status %d, want %d: %s", req.Method, req.URL.Path, res.StatusCode, wantStatus, raw)
	}
	var value T
	if len(raw) > 0 {
		must(c.t, json.Unmarshal(raw, &value))
	}
	return value
}

type object = map[string]any

type failure struct {
	Error struct {
		Code   string
		Fields map[string]string
	}
}

func (c *client) login() {
	c.t.Helper()
	c.answerPasskey(c.enterPassword(), 200)
}

func mirror() catalog.ProductInput {
	return catalog.ProductInput{
		Title: "Miroir Été", Status: "active",
		Options: []catalog.Option{{Name: "Couleur", Values: []catalog.OptionValue{{Name: "Rose"}, {Name: "Ivoire"}}}},
		Variants: []catalog.VariantInput{
			{OptionValues: []string{"Rose"}, SKU: "M-R", PriceCents: 3990, TrackInventory: true, InitialStock: 5},
			{OptionValues: []string{"Ivoire"}, SKU: "M-I", PriceCents: 3990, TrackInventory: true},
		},
	}
}

func asInput(p catalog.Product) catalog.ProductInput {
	in := catalog.ProductInput{Version: p.Version, Handle: p.Handle, Title: p.Title, Status: p.Status, Options: p.Options, Media: p.Media, CollectionIDs: p.CollectionIDs}
	for _, v := range p.Variants {
		sku := ""
		if v.SKU != nil {
			sku = *v.SKU
		}
		in.Variants = append(in.Variants, catalog.VariantInput{ID: v.ID, OptionValues: v.OptionValues, SKU: sku, PriceCents: v.PriceCents, TrackInventory: v.TrackInventory})
	}
	return in
}

func TestAdminNeedsSession(t *testing.T) {
	c := newClient(t)
	for _, path := range []string{"/api/admin/products", "/api/admin/session", "/api/admin/unknown"} {
		call[failure](c, "GET", path, nil, 401)
	}
	call[failure](c, "POST", "/api/admin/products", mirror(), 401)
	wrong := call[failure](c, "POST", "/api/admin/session", object{"email": testEmail, "password": "wrong"}, 401)
	unknown := call[failure](c, "POST", "/api/admin/session", object{"email": "x@example.test", "password": "wrong"}, 401)
	if wrong.Error.Code != unknown.Error.Code {
		t.Error("the answer tells whether an account exists")
	}
	c.login()
	call[object](c, "GET", "/api/admin/products", nil, 200)
	call[failure](c, "GET", "/api/admin/unknown", nil, 404)
	call[object](c, "DELETE", "/api/admin/session", nil, 204)
	call[failure](c, "GET", "/api/admin/products", nil, 401)
}

func TestExpiredAndDisabledSessions(t *testing.T) {
	c := newClient(t)
	c.login()
	_, err := c.pool.Exec(t.Context(), `UPDATE staff_users SET disabled = true`)
	must(t, err)
	call[failure](c, "GET", "/api/admin/session", nil, 401)
	_, err = c.pool.Exec(t.Context(), `UPDATE staff_users SET disabled = false; UPDATE staff_sessions SET expires_at = now() - interval '1 second'`)
	must(t, err)
	call[failure](c, "GET", "/api/admin/session", nil, 401)
}

func TestLoginIsRateLimited(t *testing.T) {
	c := newClient(t)
	for range 10 {
		call[failure](c, "POST", "/api/admin/session", object{"email": testEmail, "password": "wrong"}, 401)
	}
	call[failure](c, "POST", "/api/admin/session", object{"email": testEmail, "password": testPassword}, 429)
}

func TestStrangersCannotLockAnAccount(t *testing.T) {
	c := newClient(t)
	// Another address has used up its own attempts on this account.
	_, err := c.pool.Exec(t.Context(), `INSERT INTO rate_limits (key, count) VALUES ($1, 10), ($2, 10)`, "staff:"+testEmail+":203.0.113.9", "staff:"+testEmail)
	must(t, err)
	c.login()
}

func TestCrossSiteWritesAreRefused(t *testing.T) {
	c := newClient(t)
	c.login()
	req, err := http.NewRequest("POST", c.base+"/api/admin/products", strings.NewReader("{}"))
	must(t, err)
	req.Header.Set("Sec-Fetch-Site", "cross-site")
	res, err := c.http.Do(req)
	must(t, err)
	res.Body.Close()
	if res.StatusCode != 403 {
		t.Errorf("status %d, want 403", res.StatusCode)
	}
}

func TestProductLifecycle(t *testing.T) {
	c := newClient(t)
	c.login()
	created := call[catalog.Product](c, "POST", "/api/admin/products", mirror(), 201)
	if created.Handle != "miroir-ete" || created.Variants[0].Stock != 5 || created.Options[0].Values[0].Code != "rose" {
		t.Fatalf("unexpected product: %+v", created)
	}
	path := "/api/admin/products/" + created.ID

	// Swapping SKUs and option values between two variants works in one save.
	in := asInput(created)
	in.Variants[0].SKU, in.Variants[1].SKU = in.Variants[1].SKU, in.Variants[0].SKU
	in.Variants[0].OptionValues, in.Variants[1].OptionValues = in.Variants[1].OptionValues, in.Variants[0].OptionValues
	updated := call[catalog.Product](c, "PUT", path, in, 200)
	if updated.Variants[0].Stock != 5 || *updated.Variants[0].SKU != "M-I" || updated.Version != 2 {
		t.Fatalf("unexpected update: %+v", updated)
	}
	call[failure](c, "PUT", path, in, 409) // stale version

	in = asInput(updated)
	in.Variants = in.Variants[:1]
	if left := call[catalog.Product](c, "PUT", path, in, 200); len(left.Variants) != 1 {
		t.Errorf("variant not removed: %+v", left.Variants)
	}
	copied := call[catalog.Product](c, "POST", path+"/duplicate", nil, 201)
	if copied.Status != "draft" || copied.Variants[0].Stock != 0 || copied.Variants[0].SKU != nil {
		t.Errorf("unexpected copy: %+v", copied)
	}
	call[object](c, "DELETE", path, nil, 204)
	call[failure](c, "GET", path, nil, 404)
	call[failure](c, "GET", "/api/admin/products/not-a-uuid", nil, 404)
}

func TestProductValidation(t *testing.T) {
	c := newClient(t)
	c.login()
	call[catalog.Product](c, "POST", "/api/admin/products", mirror(), 201)
	lower := 100
	cases := map[string]struct {
		field  string
		change func(*catalog.ProductInput)
	}{
		"title":     {"title", func(p *catalog.ProductInput) { p.Title = " " }},
		"handle":    {"handle", func(p *catalog.ProductInput) { p.Variants[0].SKU, p.Variants[1].SKU = "", "" }},
		"sku":       {"variants", func(p *catalog.ProductInput) { p.Handle = "other" }},
		"price":     {"variants.0.priceCents", func(p *catalog.ProductInput) { p.Variants[0].PriceCents = -1 }},
		"compareAt": {"variants.0.compareAtCents", func(p *catalog.ProductInput) { p.Variants[0].CompareAtCents = &lower }},
		"option":    {"variants.0.optionValues", func(p *catalog.ProductInput) { p.Variants[0].OptionValues = []string{"Vert"} }},
		"twice":     {"variants.1.optionValues", func(p *catalog.ProductInput) { p.Variants[1].OptionValues = []string{"Rose"} }},
		"script":    {"media.0.url", func(p *catalog.ProductInput) { p.Media = []catalog.Media{{URL: "javascript:alert(1)"}} }},
		"none":      {"variants", func(p *catalog.ProductInput) { p.Variants = nil }},
	}
	for name, test := range cases {
		t.Run(name, func(t *testing.T) {
			in := mirror()
			test.change(&in)
			if got := call[failure](c, "POST", "/api/admin/products", in, 422); got.Error.Fields[test.field] == "" {
				t.Errorf("no message on %s: %+v", test.field, got.Error.Fields)
			}
		})
	}
	call[failure](c, "POST", "/api/admin/products", object{"title": "x", "surprise": true}, 400)
}

func TestVariantOfAnotherProductIsRefused(t *testing.T) {
	c := newClient(t)
	c.login()
	first := call[catalog.Product](c, "POST", "/api/admin/products", mirror(), 201)
	in := mirror()
	in.Handle, in.Variants[0].SKU, in.Variants[1].SKU = "second", "", ""
	second := call[catalog.Product](c, "POST", "/api/admin/products", in, 201)
	stolen := asInput(second)
	stolen.Variants[0].ID = first.Variants[0].ID
	call[failure](c, "PUT", "/api/admin/products/"+second.ID, stolen, 422)
}

func TestListFilters(t *testing.T) {
	c := newClient(t)
	c.login()
	product := call[catalog.Product](c, "POST", "/api/admin/products", mirror(), 201)
	type list struct {
		Items []catalog.ProductRow
		Total int
	}
	for query, want := range map[string]int{
		"": 1, "?q=m-r": 1, "?q=%25": 0, "?q=miroir": 1, "?status=active": 1, "?status=draft": 0,
		"?sort=-stock": 1, "?type=x": 0, "?collection=nope": 0, "?page=2": 1,
	} {
		if got := call[list](c, "GET", "/api/admin/products"+query, nil, 200); got.Total != want {
			t.Errorf("%q: total %d, want %d", query, got.Total, want)
		}
	}
	call[failure](c, "GET", "/api/admin/products?sort=id%3Bdrop", nil, 400)
	got := call[map[string]int](c, "POST", "/api/admin/products/bulk", object{"ids": []string{product.ID}, "action": "archive"}, 200)
	if got["changed"] != 1 {
		t.Errorf("bulk: %v", got)
	}
	call[failure](c, "GET", "/api/store/products/miroir-ete", nil, 404)
}

func TestInventory(t *testing.T) {
	c := newClient(t)
	c.login()
	product := call[catalog.Product](c, "POST", "/api/admin/products", mirror(), 201)
	variant := product.Variants[0].ID
	adjust := func(mode string, quantity, status int) {
		t.Helper()
		call[object](c, "POST", "/api/admin/inventory/adjustments", object{"variantId": variant, "mode": mode, "quantity": quantity, "reason": "count"}, status)
	}
	adjust("set", 20, 201)
	adjust("delta", -21, 422)
	adjust("delta", 0, 422)

	var wait sync.WaitGroup
	for range 10 {
		wait.Go(func() {
			_, err := catalog.Store{DB: c.pool}.AdjustStock(t.Context(), catalog.AdjustmentInput{VariantID: variant, Mode: "delta", Quantity: -1, Reason: "damaged"}, testEmail)
			if err != nil {
				t.Error(err)
			}
		})
	}
	wait.Wait()
	history := call[struct {
		Items []catalog.Adjustment
		Total int
	}](c, "GET", "/api/admin/inventory/"+variant+"/adjustments", nil, 200)
	if history.Total != 12 || history.Items[0].StockAfter != 10 || history.Items[0].StaffEmail != testEmail {
		t.Errorf("unexpected history: total %d, last %+v", history.Total, history.Items[0])
	}
	low := call[struct{ Total int }](c, "GET", "/api/admin/inventory?maxStock=0", nil, 200)
	if low.Total != 1 {
		t.Errorf("out of stock: %d, want 1", low.Total)
	}
}

func TestHistoryOutlivesTheVariant(t *testing.T) {
	c := newClient(t)
	c.login()
	product := call[catalog.Product](c, "POST", "/api/admin/products", mirror(), 201)
	in := asInput(product)
	in.Variants = in.Variants[1:]
	call[catalog.Product](c, "PUT", "/api/admin/products/"+product.ID, in, 200)
	call[object](c, "DELETE", "/api/admin/products/"+product.ID, nil, 204)
	var title, variant string
	must(t, c.pool.QueryRow(t.Context(), `SELECT product_title, variant_title FROM inventory_adjustments WHERE variant_id = $1`, product.Variants[0].ID).Scan(&title, &variant))
	if title != "Miroir Été" || variant != "Rose" {
		t.Errorf("history reads %q, %q", title, variant)
	}
}

func TestStaleFormsKeepMemberships(t *testing.T) {
	c := newClient(t)
	c.login()
	product := call[catalog.Product](c, "POST", "/api/admin/products", mirror(), 201)
	productPath := "/api/admin/products/" + product.ID
	collection := call[catalog.CollectionDetail](c, "POST", "/api/admin/collections", object{"title": "A", "productIds": []string{product.ID}}, 201)
	call[failure](c, "PUT", productPath, asInput(product), 409) // opened before the collection was made

	in := asInput(call[catalog.Product](c, "GET", productPath, nil, 200))
	in.CollectionIDs = nil
	call[catalog.Product](c, "PUT", productPath, in, 200)
	stale := object{"version": collection.Version, "title": "A", "productIds": collection.ProductIDs}
	call[failure](c, "PUT", "/api/admin/collections/"+collection.ID, stale, 409)
}

func TestLongTitleGetsAHandle(t *testing.T) {
	c := newClient(t)
	c.login()
	in := mirror()
	in.Title = strings.Repeat("miroir ", 30)
	if got := call[catalog.Product](c, "POST", "/api/admin/products", in, 201); len(got.Handle) > 100 || strings.HasSuffix(got.Handle, "-") {
		t.Errorf("handle %q", got.Handle)
	}
}

func TestSeedAndStorefront(t *testing.T) {
	c := newClient(t)
	ctx := t.Context()
	_, err := c.pool.Exec(ctx, `INSERT INTO product_settings (slug, name, price_cents, stock, hidden) VALUES ('le-halo', 'Le Halo Pro', 4500, 7, false), ('le-muse', NULL, NULL, NULL, true); INSERT INTO product_settings (slug, is_new) VALUES ('essentiel-360', false), ('le-studio', true)`)
	must(t, err)
	store := catalog.Store{DB: c.pool}
	images := media.Store{Dir: t.TempDir()}
	if store.Seed(ctx, t.TempDir(), images.Save) == nil {
		t.Error("an import without its images succeeded")
	}
	must(t, store.Seed(ctx, "../../../nuzo/assets/images", images.Save)) // nothing was left behind
	if store.Seed(ctx, "../../../nuzo/assets/images", images.Save) == nil {
		t.Error("a second import was accepted")
	}
	type list struct {
		Items []catalog.PublicProduct
		Total int
	}
	if got := call[list](c, "GET", "/api/store/products", nil, 200); got.Total != 3 {
		t.Errorf("products: %d, want 3 (one is hidden)", got.Total)
	}
	if got := call[list](c, "GET", "/api/store/products?collection=miroirs", nil, 200); got.Total != 1 || got.Items[0].Handle != "le-halo" {
		t.Errorf("collection: %+v", got)
	}
	if got := call[list](c, "GET", "/api/store/products?collection=nouveautes", nil, 200); got.Total != 1 || got.Items[0].Handle != "le-studio" {
		t.Errorf("former \"new\" switches not applied: %+v", got)
	}
	if got := call[list](c, "GET", "/api/store/products?collection=unknown", nil, 200); got.Total != 0 {
		t.Errorf("unknown collection: %d products", got.Total)
	}
	halo := call[object](c, "GET", "/api/store/products/le-halo", nil, 200)
	first := halo["variants"].([]any)[0].(object)
	if halo["title"] != "Le Halo Pro" || first["priceCents"] != 4500.0 || first["available"] != true {
		t.Errorf("former settings not applied: %v", halo)
	}
	for _, private := range []string{"stock", "costCents", "sku"} {
		if _, leaked := first[private]; leaked {
			t.Errorf("%s is public", private)
		}
	}
	call[failure](c, "GET", "/api/store/products/le-muse", nil, 404)
}

func TestCollections(t *testing.T) {
	c := newClient(t)
	c.login()
	product := call[catalog.Product](c, "POST", "/api/admin/products", mirror(), 201)
	created := call[catalog.CollectionDetail](c, "POST", "/api/admin/collections", object{"title": "Été", "published": true, "productIds": []string{product.ID}}, 201)
	if created.Handle != "ete" || created.ProductCount != 1 {
		t.Fatalf("unexpected collection: %+v", created)
	}
	call[failure](c, "POST", "/api/admin/collections", object{"title": "Été"}, 422)
	path := "/api/admin/collections/" + created.ID
	call[failure](c, "PUT", path, object{"version": created.Version, "title": "Été", "productIds": []string{created.ID}}, 422) // not a product
	if got := call[catalog.CollectionDetail](c, "PUT", path, object{"version": created.Version, "title": "Hiver"}, 200); got.Handle != "hiver" || len(got.ProductIDs) != 0 {
		t.Errorf("unexpected update: %+v", got)
	}
	call[object](c, "DELETE", path, nil, 204)
	call[failure](c, "DELETE", path, nil, 404)
}

func TestUpload(t *testing.T) {
	c := newClient(t)
	c.login()
	upload := func(content []byte, status int) object {
		var body bytes.Buffer
		form := multipart.NewWriter(&body)
		part, err := form.CreateFormFile("file", "../../evil.html")
		must(t, err)
		_, err = part.Write(content)
		must(t, err)
		must(t, form.Close())
		req, err := http.NewRequest("POST", c.base+"/api/admin/files", &body)
		must(t, err)
		req.Header.Set("Content-Type", form.FormDataContentType())
		return send[object](c, req, status)
	}
	upload([]byte("<html><script>alert(1)</script></html>"), 422)
	upload([]byte("<svg xmlns='http://www.w3.org/2000/svg'/>"), 422)
	upload(make([]byte, 11<<20), 413)
	picture, err := os.ReadFile("../../../nuzo/assets/images/p-muse.webp")
	must(t, err)
	url := upload(picture, 201)["url"].(string)
	res, err := c.http.Get(c.base + url)
	must(t, err)
	defer res.Body.Close()
	if got, _ := io.ReadAll(res.Body); !bytes.Equal(got, picture) || res.Header.Get("Content-Type") != "image/webp" {
		t.Errorf("image not served back: %s", res.Header.Get("Content-Type"))
	}
}

func TestMigrateKeepsExistingStorefront(t *testing.T) {
	c := newClient(t)
	ctx := t.Context()
	// As on production: the storefront's tables exist, the backend has never run.
	drop := `ALTER TABLE order_events DROP COLUMN staff_email; ALTER TABLE order_items DROP COLUMN variant_id, DROP COLUMN stock_taken; ALTER TABLE orders DROP COLUMN discount_id, DROP COLUMN discount_code, DROP COLUMN discount_cents; DROP TABLE shop_settings, discounts, refunds, backend_migrations, customer_notes, staff_passkeys, staff_logins, staff_sessions, staff_users, inventory_adjustments, collection_products, collections, product_media, product_variants, products`
	_, err := c.pool.Exec(ctx, drop)
	must(t, err)
	applied, err := db.Migrate(ctx, c.pool)
	must(t, err)
	if len(applied) != 8 {
		t.Errorf("applied %v, want only the eight backend migrations", applied)
	}
	if applied, err = db.Migrate(ctx, c.pool); err != nil || len(applied) != 0 {
		t.Errorf("second run applied %v (%v)", applied, err)
	}
	// Stopped before its last migration, the storefront's schema is refused.
	_, err = c.pool.Exec(ctx, drop+`, auth_tokens`)
	must(t, err)
	if _, err = db.Migrate(ctx, c.pool); err == nil {
		t.Error("an incomplete storefront schema was accepted")
	}
}

// newBrowser is a second visitor, with its own cookies.
func newBrowser(t *testing.T) *http.Client {
	t.Helper()
	jar, err := cookiejar.New(nil)
	must(t, err)
	return &http.Client{Jar: jar}
}
