package customers

import (
	"context"
	"net/http"
	"strconv"

	"nuzo/backend/internal/csvfile"
	"nuzo/backend/internal/web"
)

var exportHeader = []string{"Nom", "E-mail", "Compte", "Première activité", "Dernière activité", "Commandes", "Dépensé (€)"}

func (s Store) exportRows(ctx context.Context, search, segment string) ([][]string, error) {
	list, err := s.List(ctx, search, segment, web.Page{Limit: csvfile.MaxRows})
	if err != nil {
		return nil, err
	}
	rows := make([][]string, len(list.Items))
	for i, c := range list.Items {
		first, err := csvfile.Date(c.FirstSeen)
		if err != nil {
			return nil, err
		}
		last, err := csvfile.Date(c.LastSeen)
		if err != nil {
			return nil, err
		}
		account := "Non"
		if c.HasAccount {
			account = "Oui"
		}
		rows[i] = []string{csvfile.Cell(c.Name), csvfile.Cell(c.Email), csvfile.Cell(account), first, last, csvfile.Cell(strconv.Itoa(c.OrderCount)), csvfile.Euros(c.SpentCents)}
	}
	return rows, nil
}

func (h Handler) export(w http.ResponseWriter, r *http.Request) error {
	rows, err := h.Store.exportRows(r.Context(), r.URL.Query().Get("q"), r.URL.Query().Get("segment"))
	if err != nil {
		return err
	}
	return csvfile.Send(w, "clients.csv", exportHeader, rows)
}
