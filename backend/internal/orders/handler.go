package orders

import (
	"net/http"
	"strings"

	"nuzo/backend/internal/csvfile"
	"nuzo/backend/internal/staff"
	"nuzo/backend/internal/web"
)

type Handler struct{ Store Store }

// AdminRoutes must be mounted behind staff.Handler.Require.
func (h Handler) AdminRoutes(mux *http.ServeMux) {
	routes := map[string]web.Handler{
		"GET /api/admin/overview":                              h.overview,
		"GET /api/admin/analytics":                             h.analytics,
		"GET /api/admin/orders":                                h.list,
		"GET /api/admin/orders/export.csv":                     h.export,
		"GET /api/admin/orders/selection":                      h.selection,
		"POST /api/admin/orders/prepare":                       h.prepare,
		"GET /api/admin/orders/{id}":                           h.get,
		"POST /api/admin/orders/{id}/status":                   h.changeStatus,
		"PUT /api/admin/orders/{id}/note":                      h.saveNote,
		"POST /api/admin/orders/{id}/refunds":                  h.refund,
		"POST /api/admin/orders/{id}/refunds/{refund}/check":   h.checkRefund,
		"POST /api/admin/orders/{id}/refunds/{refund}/send":    h.sendRefund,
		"POST /api/admin/orders/{id}/refunds/{refund}/abandon": h.abandonRefund,
		"GET /api/admin/failed-checkouts":                      h.failedCheckouts,
		"GET /api/admin/emails":                                h.emails,
		"POST /api/admin/emails/{id}/resend":                   h.resend,
	}
	for pattern, handler := range routes {
		mux.Handle(pattern, handler)
	}
}

func filterFrom(r *http.Request) (Filter, error) {
	filter := Filter{Search: r.URL.Query().Get("q")}
	if raw := r.URL.Query().Get("status"); raw != "" {
		filter.Statuses = strings.Split(raw, ",")
	}
	for _, status := range filter.Statuses {
		if _, known := labels[status]; !known {
			return filter, web.BadRequest("Statut inconnu.")
		}
	}
	return filter, nil
}

func (h Handler) overview(w http.ResponseWriter, r *http.Request) error {
	overview, err := h.Store.Overview(r.Context(), staff.Current(r.Context()))
	if err != nil {
		return err
	}
	web.WriteJSON(w, http.StatusOK, overview)
	return nil
}

func (h Handler) analytics(w http.ResponseWriter, r *http.Request) error {
	days, known := map[string]int{"": 30, "7": 7, "30": 30, "90": 90}[r.URL.Query().Get("days")]
	if !known {
		return web.BadRequest("Période inconnue.")
	}
	report, err := h.Store.Analytics(r.Context(), days)
	if err != nil {
		return err
	}
	web.WriteJSON(w, http.StatusOK, report)
	return nil
}

func (h Handler) list(w http.ResponseWriter, r *http.Request) error {
	filter, err := filterFrom(r)
	if err != nil {
		return err
	}
	list, err := h.Store.List(r.Context(), filter, web.PageFrom(r))
	if err != nil {
		return err
	}
	web.WriteJSON(w, http.StatusOK, list)
	return nil
}

func (h Handler) export(w http.ResponseWriter, r *http.Request) error {
	filter, err := filterFrom(r)
	if err != nil {
		return err
	}
	rows, err := h.Store.exportRows(r.Context(), filter)
	if err != nil {
		return err
	}
	return csvfile.Send(w, "commandes.csv", exportHeader, rows)
}

// respondWithOrder answers a change with the order as it now is.
func (h Handler) respondWithOrder(w http.ResponseWriter, r *http.Request, id string) error {
	order, err := h.Store.Get(r.Context(), id)
	if err != nil {
		return err
	}
	web.WriteJSON(w, http.StatusOK, order)
	return nil
}

func (h Handler) get(w http.ResponseWriter, r *http.Request) error {
	id, err := web.PathID(r)
	if err != nil {
		return err
	}
	return h.respondWithOrder(w, r, id)
}

func (h Handler) changeStatus(w http.ResponseWriter, r *http.Request) error {
	id, err := web.PathID(r)
	if err != nil {
		return err
	}
	input, err := web.ReadJSON[StatusInput](w, r)
	if err != nil {
		return err
	}
	if err := h.Store.ChangeStatus(r.Context(), id, input, staff.Current(r.Context()).Email); err != nil {
		return err
	}
	return h.respondWithOrder(w, r, id)
}

func (h Handler) saveNote(w http.ResponseWriter, r *http.Request) error {
	id, err := web.PathID(r)
	if err != nil {
		return err
	}
	input, err := web.ReadJSON[struct {
		Note string `json:"note"`
	}](w, r)
	if err != nil {
		return err
	}
	if err := h.Store.SaveNote(r.Context(), id, input.Note); err != nil {
		return err
	}
	return h.respondWithOrder(w, r, id)
}

func (h Handler) refund(w http.ResponseWriter, r *http.Request) error {
	id, err := web.PathID(r)
	if err != nil {
		return err
	}
	input, err := web.ReadJSON[RefundInput](w, r)
	if err != nil {
		return err
	}
	refund, err := h.Store.Refund(r.Context(), id, input, staff.Current(r.Context()).Email)
	if err != nil {
		return err
	}
	web.WriteJSON(w, http.StatusOK, refund)
	return nil
}

// onRefund runs one action on the refund named in the path.
func onRefund(w http.ResponseWriter, r *http.Request, action func(orderID, refundID string) (Refund, error)) error {
	id, err := web.PathID(r)
	if err != nil {
		return err
	}
	refundID := r.PathValue("refund")
	if !web.IsUUID(refundID) {
		return web.NotFound("Ce remboursement n’existe pas.")
	}
	refund, err := action(id, refundID)
	if err != nil {
		return err
	}
	web.WriteJSON(w, http.StatusOK, refund)
	return nil
}

func (h Handler) checkRefund(w http.ResponseWriter, r *http.Request) error {
	return onRefund(w, r, func(orderID, refundID string) (Refund, error) {
		return h.Store.CheckRefund(r.Context(), orderID, refundID)
	})
}

func (h Handler) sendRefund(w http.ResponseWriter, r *http.Request) error {
	return onRefund(w, r, func(orderID, refundID string) (Refund, error) {
		return h.Store.SendRefund(r.Context(), orderID, refundID)
	})
}

func (h Handler) abandonRefund(w http.ResponseWriter, r *http.Request) error {
	input, err := web.ReadJSON[struct {
		CheckedOnStripe bool `json:"checkedOnStripe"`
	}](w, r)
	if err != nil {
		return err
	}
	return onRefund(w, r, func(orderID, refundID string) (Refund, error) {
		return h.Store.AbandonRefund(r.Context(), orderID, refundID, input.CheckedOnStripe)
	})
}

func (h Handler) failedCheckouts(w http.ResponseWriter, r *http.Request) error {
	list, err := h.Store.FailedCheckouts(r.Context(), web.PageFrom(r))
	if err != nil {
		return err
	}
	web.WriteJSON(w, http.StatusOK, list)
	return nil
}

func (h Handler) emails(w http.ResponseWriter, r *http.Request) error {
	list, err := h.Store.Outbox.List(r.Context(), web.PageFrom(r), staff.Current(r.Context()).Can(staff.Customers))
	if err != nil {
		return err
	}
	web.WriteJSON(w, http.StatusOK, list)
	return nil
}

func (h Handler) resend(w http.ResponseWriter, r *http.Request) error {
	id, err := web.PathID(r)
	if err != nil {
		return err
	}
	if err := h.Store.Outbox.Resend(r.Context(), id, staff.Current(r.Context()).Can(staff.Customers)); err != nil {
		return err
	}
	w.WriteHeader(http.StatusNoContent)
	return nil
}
