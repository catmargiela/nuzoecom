package catalog

import (
	"context"
	"errors"
	"fmt"
	"maps"
	"net/http"
	"slices"
	"strconv"

	"github.com/jackc/pgx/v5"

	"nuzo/backend/internal/csvfile"
	"nuzo/backend/internal/staff"
	"nuzo/backend/internal/web"
)

const (
	maxCSV = 20 << 20
	// What one answer lists at most; the counts are always complete.
	maxListedChanges = 200
	maxListedErrors  = 100
)

// ImportReport says what an import does, or would do.
type ImportReport struct {
	Created   int            `json:"created"`
	Updated   int            `json:"updated"`
	Unchanged int            `json:"unchanged"`
	Changes   []ImportChange `json:"changes"`
	// IgnoredColumns are in the file but mean nothing to the import.
	IgnoredColumns []string `json:"ignoredColumns"`
}

type ImportChange struct {
	Title   string   `json:"title"`
	Details []string `json:"details"`
}

func newReport(table csvfile.Table) ImportReport {
	return ImportReport{Changes: []ImportChange{}, IgnoredColumns: table.Ignored}
}

func (r *ImportReport) list(change ImportChange) {
	if len(r.Changes) < maxListedChanges {
		r.Changes = append(r.Changes, change)
	}
}

// lineErrors holds the first problem of each line of the file.
type lineErrors map[int]string

func (e lineErrors) add(line int, message string) {
	if _, known := e[line]; !known {
		e[line] = message
	}
}

// err answers with fields named after the lines. An import is all or nothing.
func (e lineErrors) err() error {
	if len(e) == 0 {
		return nil
	}
	fields := map[string]string{}
	for _, line := range slices.Sorted(maps.Keys(e)) {
		if len(fields) < maxListedErrors {
			fields[strconv.Itoa(line)] = e[line]
		}
	}
	message := "1 ligne est à corriger. Rien n’a été importé."
	if len(e) > 1 {
		message = fmt.Sprintf("%d lignes sont à corriger. Rien n’a été importé.", len(e))
	}
	return &web.Error{Status: http.StatusUnprocessableEntity, Code: "invalid", Message: message, Fields: fields}
}

var errOnlyPreview = errors.New("preview")

// importing runs work in one transaction, undone at the end unless apply is set: the preview
// goes through the very same steps as the import.
func (s Store) importing(ctx context.Context, apply bool, work func(tx pgx.Tx) error) error {
	err := pgx.BeginFunc(ctx, s.DB, func(tx pgx.Tx) error {
		if err := work(tx); err != nil {
			return err
		}
		// Checks left for the end of the transaction would otherwise never run in a preview.
		if _, err := tx.Exec(ctx, `SET CONSTRAINTS ALL IMMEDIATE`); err != nil {
			return err
		}
		if !apply {
			return errOnlyPreview
		}
		return nil
	})
	if errors.Is(err, errOnlyPreview) {
		return nil
	}
	return translate(err)
}

// readImport takes the CSV of the "file" field; the field "apply" tells an import from its preview.
func readImport(w http.ResponseWriter, r *http.Request, known []string) (table csvfile.Table, apply bool, err error) {
	content, err := web.FormFile(w, r, maxCSV, "Choisissez un fichier CSV.", "20 Mo au maximum par fichier.")
	if err != nil {
		return table, false, err
	}
	table, err = csvfile.Read(content, known)
	return table, r.PostFormValue("apply") == "true", err
}

func (h Handler) exportProducts(w http.ResponseWriter, r *http.Request) error {
	filter, err := productFilter(r)
	if err != nil {
		return err
	}
	rows, err := h.Store.productExport(r.Context(), filter)
	if err != nil {
		return err
	}
	return csvfile.Send(w, "produits.csv", productTitles(), rows)
}

func (h Handler) importProducts(w http.ResponseWriter, r *http.Request) error {
	table, apply, err := readImport(w, r, productTitles())
	if err != nil {
		return err
	}
	report, err := h.Store.ImportProducts(r.Context(), table, apply, staff.Current(r.Context()).Email)
	return reply(w, http.StatusOK, report, err)
}

func (h Handler) exportStock(w http.ResponseWriter, r *http.Request) error {
	limit, err := stockLimit(r)
	if err != nil {
		return err
	}
	rows, err := h.Store.stockExport(r.Context(), r.URL.Query().Get("q"), limit)
	if err != nil {
		return err
	}
	return csvfile.Send(w, "stock.csv", stockTitles, rows)
}

func (h Handler) importStock(w http.ResponseWriter, r *http.Request) error {
	table, apply, err := readImport(w, r, stockTitles)
	if err != nil {
		return err
	}
	report, err := h.Store.ImportStock(r.Context(), table, r.PostFormValue("reason"), apply, staff.Current(r.Context()).Email)
	return reply(w, http.StatusOK, report, err)
}
