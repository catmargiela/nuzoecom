package server_test

import (
	"bytes"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"strings"
	"testing"

	"nuzo/backend/internal/catalog"
)

const (
	productsImport = "/api/admin/products/import"
	stockImport    = "/api/admin/inventory/import"
)

func importCSV[T any](c *client, path, content string, apply bool, status int) T {
	c.t.Helper()
	var body bytes.Buffer
	form := multipart.NewWriter(&body)
	part, err := form.CreateFormFile("file", "x.csv")
	must(c.t, err)
	_, err = io.WriteString(part, content)
	must(c.t, err)
	must(c.t, form.WriteField("apply", fmt.Sprint(apply)))
	must(c.t, form.WriteField("reason", "count"))
	must(c.t, form.Close())
	req, err := http.NewRequest("POST", c.base+path, &body)
	must(c.t, err)
	req.Header.Set("Content-Type", form.FormDataContentType())
	return send[T](c, req, status)
}

func (c *client) export(path string) string {
	c.t.Helper()
	res, err := c.http.Get(c.base + path)
	must(c.t, err)
	defer res.Body.Close()
	content, err := io.ReadAll(res.Body)
	must(c.t, err)
	if res.StatusCode != 200 {
		c.t.Fatalf("%s: %d %s", path, res.StatusCode, content)
	}
	return string(content)
}

func (c *client) product(id string) catalog.Product {
	c.t.Helper()
	return call[catalog.Product](c, "GET", "/api/admin/products/"+id, nil, 200)
}

func counts(r catalog.ImportReport) [3]int { return [3]int{r.Created, r.Updated, r.Unchanged} }

func TestProductsSurviveARoundTrip(t *testing.T) {
	c := newClient(t)
	c.login()
	in := mirror()
	in.Description, in.Highlights, in.Tags = "Une ligne.\r\nUne \"autre\" ; encore.", []string{"Léger, pliable", "360°"}, []string{"miroir", "été"}
	in.Variants[0].Barcode, in.Variants[0].SKU = "0123456789012", "007"
	in.Media = []catalog.Media{{URL: "/media/a.webp", Alt: "Face", OptionValue: "Rose"}}
	made := call[catalog.Product](c, "POST", "/api/admin/products", in, 201)
	file := c.export("/api/admin/products/export.csv")
	report := importCSV[catalog.ImportReport](c, productsImport, file, true, 200)
	if counts(report) != [3]int{0, 0, 1} || len(report.IgnoredColumns) != 0 {
		t.Errorf("an untouched export changes something: %+v", report)
	}
	if after := c.product(made.ID); after.Version != made.Version {
		t.Errorf("version %d, was %d", after.Version, made.Version)
	}
}

func TestAnOldFileDoesNotUndoACorrection(t *testing.T) {
	c := newClient(t)
	c.login()
	made := call[catalog.Product](c, "POST", "/api/admin/products", mirror(), 201)
	old := c.export("/api/admin/products/export.csv")
	in := asInput(made)
	in.Title = "Corrigé"
	call[catalog.Product](c, "PUT", "/api/admin/products/"+made.ID, in, 200)
	if got := importCSV[failure](c, productsImport, old, true, 422); !strings.Contains(got.Error.Fields["2"], "depuis l’export") {
		t.Errorf("%+v", got.Error.Fields)
	}
	if title := c.product(made.ID).Title; title != "Corrigé" {
		t.Errorf("title: %s", title)
	}
	importCSV[catalog.ImportReport](c, productsImport, strings.Replace(old, `"1"`, `""`, 1), true, 200)
	if title := c.product(made.ID).Title; title != made.Title {
		t.Errorf("without the version: %s", title)
	}
}

func TestProductImport(t *testing.T) {
	c := newClient(t)
	c.login()
	in := mirror()
	in.Media = []catalog.Media{{URL: "/media/a.webp", OptionValue: "Rose"}}
	in.Tagline = "Accroche"
	made := call[catalog.Product](c, "POST", "/api/admin/products", in, 201)
	file := "Identifiant;Titre;Nom option 1;Valeur option 1;Prix;Stock de départ;Note\n" +
		"miroir-ete;Miroir d’été;Couleur;rose;29,9;;\n" +
		"miroir-ete;;;Vert;1 049,00 €;4;\n" +
		"vase;Vase;;;12;3;\n"

	preview := importCSV[catalog.ImportReport](c, productsImport, file, false, 200)
	if counts(preview) != [3]int{1, 1, 0} || len(preview.IgnoredColumns) != 1 {
		t.Errorf("preview: %+v", preview)
	}
	if got := strings.Join(preview.Changes[0].Details, "\n"); got != "Titre : Miroir Été → Miroir d’été\nRose · Prix : 39,90 → 29,90\nVert · Nouvelle variante, 1049,00 €, 4 en stock" {
		t.Errorf("details:\n%s", got)
	}
	if after := c.product(made.ID); after.Title != made.Title || len(after.Variants) != 2 {
		t.Errorf("the preview has written: %+v", after)
	}

	if done := importCSV[catalog.ImportReport](c, productsImport, file, true, 200); counts(done) != counts(preview) {
		t.Errorf("import %+v, preview %+v", done, preview)
	}
	after := c.product(made.ID)
	if len(after.Variants) != 3 || len(after.Media) != 1 || after.Tagline != "Accroche" || after.Variants[0].ID != made.Variants[0].ID ||
		after.Variants[0].PriceCents != 2990 || after.Variants[0].Stock != 5 || *after.Variants[0].SKU != "M-R" || after.Variants[1].PriceCents != 3990 || after.Variants[2].Stock != 4 {
		t.Errorf("after the import: %+v", after)
	}
	vase := call[struct{ Items []catalog.ProductRow }](c, "GET", "/api/admin/products?q=vase", nil, 200).Items[0]
	if vase.Status != "draft" || vase.Stock != 3 {
		t.Errorf("new product: %+v", vase)
	}
}

func TestProductImportMistakes(t *testing.T) {
	c := newClient(t)
	c.login()
	made := call[catalog.Product](c, "POST", "/api/admin/products", mirror(), 201)
	const header = "Identifiant;Titre;Nom option 1;Valeur option 1;SKU;Prix;Prix barré;Statut;Stock de départ\n"
	const good = "miroir-ete;Changé;Couleur;Rose;M-R;10;;;\n"
	for name, test := range map[string]struct{ rows, line, says string }{
		"price":           {good + "miroir-ete;;;Ivoire;M-I;gratuit;;;", "3", "Prix"},
		"compare at":      {good + "miroir-ete;;;Ivoire;M-I;10;5;;", "3", "Prix barré"},
		"status":          {"miroir-ete;Changé;;Rose;M-R;10;;En ligne;", "2", "Statut"},
		"no title":        {"miroir-ete;;;Rose;M-R;10;;;", "2", "Titre"},
		"title elsewhere": {good + "miroir-ete;Autre;;Ivoire;M-I;10;;;", "3", "première ligne"},
		"no handle":       {good + ";Vase;;;;10;;;", "3", "Identifiant"},
		"bad handle":      {good + "Mon Vase;Vase;;;;10;;;", "3", "Identifiant"},
		"variant twice":   {good + "miroir-ete;;;ROSE;M-I;10;;;", "3", "ligne 2"},
		"other option":    {"miroir-ete;Changé;Taille;Rose;M-R;10;;;", "2", "Couleur"},
		"no value":        {"miroir-ete;Changé;;;M-R;10;;;", "2", "Valeur option 1"},
		"no price":        {good + "miroir-ete;;;Vert;;;;;", "3", "Prix"},
		"stock":           {"miroir-ete;Changé;;Rose;M-R;10;;;8", "2", "page Stock"},
		"sku in the file": {good + "vase;Vase;;;M-R;10;;;", "3", "SKU"},
		"sku elsewhere":   {"vase;Vase;;;M-I;10;;;", "2", "SKU"},
		"mangled sku":     {"vase;Vase;;;3,01E+12;10;;;", "2", "format texte"},
	} {
		for _, apply := range []bool{false, true} {
			if got := importCSV[failure](c, productsImport, header+test.rows, apply, 422); !strings.Contains(got.Error.Fields[test.line], test.says) {
				t.Errorf("%s: %+v", name, got.Error.Fields)
			}
		}
	}
	importCSV[failure](c, productsImport, "Titre;Prix\nVase;10", true, 400)
	if after := c.product(made.ID); after.Version != made.Version {
		t.Error("a refused import has written")
	}
	// Two variants may swap their SKUs.
	importCSV[catalog.ImportReport](c, productsImport, "Identifiant;Titre;Valeur option 1;SKU\nmiroir-ete;Miroir;Rose;M-I\nmiroir-ete;;Ivoire;M-R", true, 200)
	if after := c.product(made.ID); *after.Variants[0].SKU != "M-I" || *after.Variants[1].SKU != "M-R" {
		t.Errorf("SKUs not swapped: %+v", after.Variants)
	}
}

func TestStockImport(t *testing.T) {
	c := newClient(t)
	c.login()
	made := call[catalog.Product](c, "POST", "/api/admin/products", mirror(), 201)
	file := c.export("/api/admin/inventory/export.csv")
	if got := importCSV[catalog.ImportReport](c, stockImport, file, true, 200); counts(got) != [3]int{0, 0, 2} {
		t.Errorf("an export left empty changes something: %+v", got)
	}
	filled := strings.Replace(file, `"5";""`, `"5";"12"`, 1)
	if got := importCSV[catalog.ImportReport](c, stockImport, filled, false, 200); counts(got) != [3]int{0, 1, 1} || got.Changes[0].Details[0] != "5 → 12" {
		t.Errorf("preview: %+v", got)
	}
	_, err := c.pool.Exec(t.Context(), `UPDATE product_variants SET track_inventory = false WHERE id = $1`, made.Variants[0].ID)
	must(t, err)
	if got := importCSV[catalog.ImportReport](c, stockImport, filled, false, 200); len(got.Changes[0].Details) != 2 {
		t.Errorf("nothing says that this stock is not tracked: %+v", got.Changes)
	}
	// A sale between the export and the import.
	_, err = c.pool.Exec(t.Context(), `UPDATE product_variants SET stock = 4 WHERE id = $1`, made.Variants[0].ID)
	must(t, err)
	if got := importCSV[failure](c, stockImport, filled, true, 422); !strings.Contains(got.Error.Fields["2"], "de 5 à 4") {
		t.Errorf("sale not noticed: %+v", got.Error.Fields)
	}
	bySKU := "sku,nouveau stock\nM-R,12\nM-I,3\n"
	importCSV[catalog.ImportReport](c, stockImport, bySKU, true, 200)
	// Sent twice, after an answer that got lost.
	if got := importCSV[catalog.ImportReport](c, stockImport, filled, true, 200); counts(got) != [3]int{0, 0, 2} {
		t.Errorf("second time: %+v", got)
	}
	after := c.product(made.ID)
	if after.Variants[0].Stock != 12 || after.Variants[1].Stock != 3 {
		t.Errorf("stock: %+v", after.Variants)
	}
	history := call[struct{ Items []catalog.Adjustment }](c, "GET", "/api/admin/inventory/"+made.Variants[0].ID+"/adjustments", nil, 200).Items[0]
	if history.Delta != 8 || history.Reason != "count" || history.Note != "Import CSV" || history.StaffEmail != testEmail {
		t.Errorf("history: %+v", history)
	}
	if got := importCSV[failure](c, stockImport, "ID variante;Nouveau stock\n"+made.Variants[0].ID+";1", true, 422); got.Error.Fields["2"] == "" {
		t.Errorf("no current stock: %+v", got.Error.Fields)
	}
	for name, rows := range map[string]string{"negative": "M-R,-1", "decimal": "M-R,1.5", "unknown": "nope,1", "none": ",1"} {
		if got := importCSV[failure](c, stockImport, "SKU,Nouveau stock\nM-I,9\n"+rows, true, 422); got.Error.Fields["3"] == "" {
			t.Errorf("%s: %+v", name, got.Error.Fields)
		}
	}
	if got := importCSV[failure](c, stockImport, "SKU,Nouveau stock\nM-R,1\nM-R,2", true, 422); !strings.Contains(got.Error.Fields["3"], "ligne 2") {
		t.Errorf("twice: %+v", got.Error.Fields)
	}
	if c.product(made.ID).Variants[1].Stock != 3 {
		t.Error("a refused import has written")
	}
}
