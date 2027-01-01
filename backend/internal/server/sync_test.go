package server_test

import (
	"slices"
	"testing"

	"nuzo/backend/internal/catalog"
	"nuzo/backend/internal/media"
	"nuzo/backend/internal/web"
)

const shopImages = "../../../nuzo/assets/images"

func handled(c *client, handle string) catalog.Product {
	c.t.Helper()
	var id string
	must(c.t, c.pool.QueryRow(c.t.Context(), `SELECT id::text FROM products WHERE handle = $1`, handle).Scan(&id))
	return call[catalog.Product](c, "GET", "/api/admin/products/"+id, nil, 200)
}

func colours(p catalog.Product) (names []string) {
	for _, variant := range p.Variants {
		names = append(names, variant.OptionValues...)
	}
	return names
}

// As in production: Le Muse was imported with its former colours and photos.
const formerMuse = `
	UPDATE products SET tagline = 'Ancien', options = '[{"name":"Couleur","values":[{"name":"Rose poudré","code":"rose","hex":"#B37770"},{"name":"Sable","code":"sable","hex":"#D5B39A"}]}]' WHERE handle = 'le-muse';
	DELETE FROM product_variants v USING products p WHERE p.id = v.product_id AND p.handle = 'le-muse' AND v.option_values <> '{Rose poudré}';
	INSERT INTO product_variants (product_id, position, option_values, price_cents, track_inventory) SELECT id, 1, '{Sable}', 1490, false FROM products WHERE handle = 'le-muse';
	DELETE FROM product_media m USING products p WHERE p.id = m.product_id AND p.handle = 'le-muse' AND m.position > 0;`

func TestSync(t *testing.T) {
	c := newClient(t)
	c.login()
	ctx := t.Context()
	store, files := catalog.Store{DB: c.pool}, media.Store{Dir: t.TempDir()}
	sync := func() []string {
		t.Helper()
		changes, err := store.Sync(ctx, shopImages, files.Save, true)
		must(t, err)
		return changes
	}
	must(t, store.Seed(ctx, shopImages, files.Save))
	if got := sync(); len(got) != 0 {
		t.Errorf("a fresh import is already complete, got %v", got)
	}

	// Never edited: becomes the product of the code, and keeps the variant both have.
	_, err := c.pool.Exec(ctx, formerMuse)
	must(t, err)
	rose := handled(c, "le-muse").Variants[0].ID
	if got := sync(); len(got) != 1 {
		t.Fatalf("changes: %v", got)
	}
	muse := handled(c, "le-muse")
	if want := []string{"Rose poudré", "Beige", "Blanc", "Gris", "Noir"}; !slices.Equal(colours(muse), want) || len(muse.Media) != 8 || muse.Variants[0].ID != rose || len(muse.CollectionIDs) != 2 {
		t.Errorf("unexpected product: %+v", muse)
	}
	if got := sync(); len(got) != 0 {
		t.Errorf("second run: %v", got)
	}
}

func TestSyncKeepsTheWorkOfTheBackOffice(t *testing.T) {
	c := newClient(t)
	c.login()
	ctx := t.Context()
	store, files := catalog.Store{DB: c.pool}, media.Store{Dir: t.TempDir()}
	must(t, store.Seed(ctx, shopImages, files.Save))
	_, err := c.pool.Exec(ctx, formerMuse+`
		UPDATE products SET version = 2, title = 'Mon Muse' WHERE handle = 'le-muse';
		UPDATE product_variants v SET stock = 7, track_inventory = true, price_cents = 1600 FROM products p WHERE p.id = v.product_id AND p.handle = 'le-muse';
		DELETE FROM products WHERE handle = 'le-halo';`)
	must(t, err)
	if preview, err := store.Sync(ctx, shopImages, files.Save, false); err != nil || len(preview) != 2 || len(handled(c, "le-muse").Variants) != 2 {
		t.Errorf("a preview changed something, or hides it: %v (%v)", preview, err)
	}
	changes, err := store.Sync(ctx, shopImages, files.Save, true)
	must(t, err)
	if len(changes) != 2 {
		t.Errorf("changes: %v", changes)
	}
	muse := handled(c, "le-muse")
	if want := []string{"Rose poudré", "Sable", "Beige", "Blanc", "Gris", "Noir"}; muse.Title != "Mon Muse" || muse.Tagline != "Ancien" || !slices.Equal(colours(muse), want) || len(muse.Media) != 8 {
		t.Errorf("unexpected product: %+v", muse)
	}
	for i, variant := range muse.Variants {
		if wantStock := []int{7, 7, 0, 0, 0, 0}[i]; variant.Stock != wantStock || variant.PriceCents != 1600 || !variant.TrackInventory {
			t.Errorf("variant %d: %+v", i, variant)
		}
	}
	if halo := handled(c, "le-halo"); len(halo.Variants) != 2 {
		t.Errorf("missing product not created: %+v", halo)
	}
	if got := call[web.List[catalog.PublicProduct]](c, "GET", "/api/store/products", nil, 200); len(got.Items) != 4 {
		t.Errorf("%d products on sale, want 4", len(got.Items))
	}
}

func TestSyncFollowsARenamedColour(t *testing.T) {
	c := newClient(t)
	c.login()
	ctx := t.Context()
	store, files := catalog.Store{DB: c.pool}, media.Store{Dir: t.TempDir()}
	must(t, store.Seed(ctx, shopImages, files.Save))
	// Its own photo is kept; the pink ones come back under the new name, never under every colour.
	_, err := c.pool.Exec(ctx, `
		UPDATE products SET version = 2, options = replace(options::text, 'Rose poudré', 'Rose')::jsonb WHERE handle = 'le-muse';
		UPDATE product_variants SET option_values = '{Rose}' WHERE option_values = '{Rose poudré}' AND product_id = (SELECT id FROM products WHERE handle = 'le-muse');
		DELETE FROM product_media WHERE product_id = (SELECT id FROM products WHERE handle = 'le-muse');
		INSERT INTO product_media (product_id, position, url) SELECT id, 0, '/mine.webp' FROM products WHERE handle = 'le-muse';`)
	must(t, err)
	_, err = store.Sync(ctx, shopImages, files.Save, true)
	must(t, err)
	muse := handled(c, "le-muse")
	under := map[string]int{}
	for _, picture := range muse.Media {
		under[picture.OptionValue]++
	}
	if len(muse.Variants) != 5 || muse.Media[0].URL != "/mine.webp" || under["Rose"] != 2 || under[""] != 3 || len(muse.Media) != 9 {
		t.Errorf("unexpected photos %v in %+v", under, muse)
	}
}
