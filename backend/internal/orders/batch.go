package orders

import (
	"context"
	"errors"
	"net/http"
	"strings"

	"nuzo/backend/internal/staff"
	"nuzo/backend/internal/web"
)

// maxBatch is above what the table shows on one page.
const maxBatch = 100

func checkIDs(ids []string) error {
	if len(ids) == 0 || len(ids) > maxBatch {
		return web.BadRequest("Choisissez entre 1 et 100 commandes.")
	}
	for _, id := range ids {
		if !web.IsUUID(id) {
			return errNotFound
		}
	}
	return nil
}

// Prepare starts the preparation of the orders still waiting for it, and counts them. One
// that has moved on since the page was read is left as it is.
func (s Store) Prepare(ctx context.Context, ids []string, staffEmail string) (int, error) {
	changed := 0
	for _, id := range ids {
		err := s.ChangeStatus(ctx, id, StatusInput{From: paid, To: processing}, staffEmail)
		var refused *web.Error
		if errors.As(err, &refused) && (refused.Status == http.StatusConflict || refused.Status == http.StatusNotFound) {
			continue
		}
		if err != nil {
			return changed, err
		}
		changed++
	}
	return changed, nil
}

func (h Handler) prepare(w http.ResponseWriter, r *http.Request) error {
	input, err := web.ReadJSON[struct {
		IDs []string `json:"ids"`
	}](w, r)
	if err != nil {
		return err
	}
	if err := checkIDs(input.IDs); err != nil {
		return err
	}
	changed, err := h.Store.Prepare(r.Context(), input.IDs, staff.Current(r.Context()).Email)
	if err != nil {
		return err
	}
	web.WriteJSON(w, http.StatusOK, map[string]int{"changed": changed})
	return nil
}

// selection answers several orders in full, in the order asked: the packing slips.
func (h Handler) selection(w http.ResponseWriter, r *http.Request) error {
	ids := strings.FieldsFunc(r.URL.Query().Get("ids"), func(c rune) bool { return c == ',' })
	if err := checkIDs(ids); err != nil {
		return err
	}
	orders := make([]Order, len(ids))
	for i, id := range ids {
		order, err := h.Store.Get(r.Context(), id)
		if err != nil {
			return err
		}
		orders[i] = order
	}
	web.WriteJSON(w, http.StatusOK, orders)
	return nil
}
