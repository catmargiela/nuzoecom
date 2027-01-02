package catalog

import (
	"net/http"
	"slices"
	"strconv"

	"nuzo/backend/internal/staff"
	"nuzo/backend/internal/web"
)

type Handler struct{ Store Store }

// AdminRoutes must be mounted behind staff.Handler.Require.
func (h Handler) AdminRoutes(mux *http.ServeMux) {
	routes := map[string]web.Handler{
		"GET /api/admin/products":                   h.listProducts,
		"POST /api/admin/products":                  h.createProduct,
		"POST /api/admin/products/bulk":             h.bulkProducts,
		"GET /api/admin/products/export.csv":        h.exportProducts,
		"POST /api/admin/products/import":           h.importProducts,
		"GET /api/admin/products/{id}":              h.getProduct,
		"PUT /api/admin/products/{id}":              h.updateProduct,
		"DELETE /api/admin/products/{id}":           h.deleteProduct,
		"POST /api/admin/products/{id}/duplicate":   h.duplicateProduct,
		"GET /api/admin/collections":                h.listCollections,
		"POST /api/admin/collections":               h.createCollection,
		"GET /api/admin/collections/{id}":           h.getCollection,
		"PUT /api/admin/collections/{id}":           h.updateCollection,
		"DELETE /api/admin/collections/{id}":        h.deleteCollection,
		"GET /api/admin/inventory":                  h.listInventory,
		"GET /api/admin/inventory/export.csv":       h.exportStock,
		"POST /api/admin/inventory/import":          h.importStock,
		"POST /api/admin/inventory/adjustments":     h.adjustStock,
		"GET /api/admin/inventory/{id}/adjustments": h.listAdjustments,
	}
	for pattern, handler := range routes {
		mux.Handle(pattern, handler)
	}
}

func (h Handler) StoreRoutes(mux *http.ServeMux) {
	mux.Handle("GET /api/store/products", web.Handler(h.storeProducts))
	mux.Handle("GET /api/store/products/{handle}", web.Handler(h.storeProduct))
	mux.Handle("GET /api/store/collections", web.Handler(h.storeCollections))
}

func reply(w http.ResponseWriter, status int, value any, err error) error {
	if err != nil {
		return err
	}
	web.WriteJSON(w, status, value)
	return nil
}

func productFilter(r *http.Request) (ProductFilter, error) {
	query := r.URL.Query()
	filter := ProductFilter{
		Status: query.Get("status"), Search: query.Get("q"), CollectionID: query.Get("collection"),
		ProductType: query.Get("type"), Sort: query.Get("sort"),
	}
	if filter.Status != "" && !slices.Contains(statuses, filter.Status) {
		return filter, web.BadRequest("Statut inconnu.")
	}
	return filter, nil
}

func (h Handler) listProducts(w http.ResponseWriter, r *http.Request) error {
	filter, err := productFilter(r)
	if err != nil {
		return err
	}
	list, err := h.Store.ListProducts(r.Context(), filter, web.PageFrom(r))
	return reply(w, http.StatusOK, list, err)
}

func (h Handler) createProduct(w http.ResponseWriter, r *http.Request) error {
	input, err := web.ReadJSON[ProductInput](w, r)
	if err != nil {
		return err
	}
	product, err := h.Store.CreateProduct(r.Context(), input, staff.Current(r.Context()).Email)
	return reply(w, http.StatusCreated, product, err)
}

func (h Handler) getProduct(w http.ResponseWriter, r *http.Request) error {
	id, err := web.PathID(r)
	if err != nil {
		return err
	}
	product, err := h.Store.GetProduct(r.Context(), id)
	return reply(w, http.StatusOK, product, err)
}

func (h Handler) updateProduct(w http.ResponseWriter, r *http.Request) error {
	id, err := web.PathID(r)
	if err != nil {
		return err
	}
	input, err := web.ReadJSON[ProductInput](w, r)
	if err != nil {
		return err
	}
	product, err := h.Store.UpdateProduct(r.Context(), id, input, staff.Current(r.Context()).Email)
	return reply(w, http.StatusOK, product, err)
}

func (h Handler) deleteProduct(w http.ResponseWriter, r *http.Request) error {
	id, err := web.PathID(r)
	if err != nil {
		return err
	}
	deleted, err := h.Store.BulkProducts(r.Context(), []string{id}, "delete")
	if err != nil {
		return err
	}
	if deleted == 0 {
		return web.NotFound("Ce produit n’existe pas ou plus.")
	}
	w.WriteHeader(http.StatusNoContent)
	return nil
}

func (h Handler) duplicateProduct(w http.ResponseWriter, r *http.Request) error {
	id, err := web.PathID(r)
	if err != nil {
		return err
	}
	product, err := h.Store.DuplicateProduct(r.Context(), id, staff.Current(r.Context()).Email)
	return reply(w, http.StatusCreated, product, err)
}

type bulkInput struct {
	IDs    []string `json:"ids"`
	Action string   `json:"action"`
}

func (h Handler) bulkProducts(w http.ResponseWriter, r *http.Request) error {
	input, err := web.ReadJSON[bulkInput](w, r)
	if err != nil {
		return err
	}
	changed, err := h.Store.BulkProducts(r.Context(), input.IDs, input.Action)
	return reply(w, http.StatusOK, map[string]int64{"changed": changed}, err)
}

func (h Handler) listCollections(w http.ResponseWriter, r *http.Request) error {
	list, err := h.Store.ListCollections(r.Context(), r.URL.Query().Get("q"), web.PageFrom(r))
	return reply(w, http.StatusOK, list, err)
}

func (h Handler) createCollection(w http.ResponseWriter, r *http.Request) error {
	input, err := web.ReadJSON[CollectionInput](w, r)
	if err != nil {
		return err
	}
	collection, err := h.Store.SaveCollection(r.Context(), "", input)
	return reply(w, http.StatusCreated, collection, err)
}

func (h Handler) getCollection(w http.ResponseWriter, r *http.Request) error {
	id, err := web.PathID(r)
	if err != nil {
		return err
	}
	collection, err := h.Store.GetCollection(r.Context(), id)
	return reply(w, http.StatusOK, collection, err)
}

func (h Handler) updateCollection(w http.ResponseWriter, r *http.Request) error {
	id, err := web.PathID(r)
	if err != nil {
		return err
	}
	input, err := web.ReadJSON[CollectionInput](w, r)
	if err != nil {
		return err
	}
	collection, err := h.Store.SaveCollection(r.Context(), id, input)
	return reply(w, http.StatusOK, collection, err)
}

func (h Handler) deleteCollection(w http.ResponseWriter, r *http.Request) error {
	id, err := web.PathID(r)
	if err != nil {
		return err
	}
	if err := h.Store.DeleteCollection(r.Context(), id); err != nil {
		return err
	}
	w.WriteHeader(http.StatusNoContent)
	return nil
}

// stockLimit reads ?maxStock=, -1 when absent.
func stockLimit(r *http.Request) (int, error) {
	raw := r.URL.Query().Get("maxStock")
	if raw == "" {
		return -1, nil
	}
	value, err := strconv.Atoi(raw)
	if err != nil || value < 0 || value > maxStock {
		return 0, web.BadRequest("maxStock invalide.")
	}
	return value, nil
}

func (h Handler) listInventory(w http.ResponseWriter, r *http.Request) error {
	limit, err := stockLimit(r)
	if err != nil {
		return err
	}
	list, err := h.Store.ListInventory(r.Context(), r.URL.Query().Get("q"), limit, web.PageFrom(r))
	return reply(w, http.StatusOK, list, err)
}

func (h Handler) adjustStock(w http.ResponseWriter, r *http.Request) error {
	input, err := web.ReadJSON[AdjustmentInput](w, r)
	if err != nil {
		return err
	}
	adjustment, err := h.Store.AdjustStock(r.Context(), input, staff.Current(r.Context()).Email)
	return reply(w, http.StatusCreated, adjustment, err)
}

func (h Handler) listAdjustments(w http.ResponseWriter, r *http.Request) error {
	id, err := web.PathID(r)
	if err != nil {
		return err
	}
	list, err := h.Store.ListAdjustments(r.Context(), id, web.PageFrom(r))
	return reply(w, http.StatusOK, list, err)
}
