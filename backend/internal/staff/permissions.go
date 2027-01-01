package staff

import (
	"net/http"
	"slices"
	"strings"

	"nuzo/backend/internal/web"
)

// Permissions of an account that is not an owner. Also listed by the CHECK of migration 0011
// and admin/src/lib/permissions.ts.
const (
	Orders    = "orders"
	Refunds   = "refunds"
	Products  = "products"
	Customers = "customers"
	Discounts = "discounts"
	Analytics = "analytics"
	Settings  = "settings"
)

var allPermissions = []string{Orders, Refunds, Products, Customers, Discounts, Analytics, Settings}

// areas gives the permission each address needs, by what follows /api/admin/. An address
// missing here is for owners only, so a new one is closed until someone decides.
var areas = map[string]string{
	"orders": Orders, "failed-checkouts": Orders, "emails": Orders,
	"products": Products, "collections": Products, "inventory": Products, "reviews": Products, "files": Products,
	"customers": Customers, "messages": Customers,
	"discounts": Discounts,
	"analytics": Analytics,
	"settings":  Settings,
}

// open are the addresses every account may use; the overview hides by itself what is not for them.
var open = []string{"session", "overview"}

var forbidden = &web.Error{Status: http.StatusForbidden, Code: "forbidden", Message: "Votre compte n’a pas accès à cette partie. Demandez à un propriétaire de la boutique."}

// Can says whether the account has a permission.
func (u User) Can(permission string) bool {
	return u.Owner || slices.Contains(u.Permissions, permission)
}

func (u User) mayUse(pattern string) bool {
	_, path, _ := strings.Cut(pattern, " ")
	parts := strings.Split(strings.TrimPrefix(path, "/api/admin/"), "/")
	if u.Owner || slices.Contains(open, parts[0]) {
		return true
	}
	permission, known := areas[parts[0]]
	if !known || !u.Can(permission) {
		return false
	}
	return !slices.Contains(parts, "refunds") || u.Can(Refunds)
}

// Restrict lets an account use only the routes of mux it has access to. It goes by the route
// mux itself picks, not by the address, so the two cannot read an address differently.
func Restrict(mux *http.ServeMux) http.Handler {
	return web.Handler(func(w http.ResponseWriter, r *http.Request) error {
		if _, pattern := mux.Handler(r); !Current(r.Context()).mayUse(pattern) {
			return forbidden
		}
		mux.ServeHTTP(w, r)
		return nil
	})
}

// Access is what an account may do.
type Access struct {
	Owner       bool     `json:"owner"`
	Permissions []string `json:"permissions"`
}

// checked returns the access in its stored form, or the message for the field "permissions".
func (a Access) checked() (Access, string) {
	if a.Owner {
		return Access{Owner: true, Permissions: []string{}}, ""
	}
	for _, permission := range a.Permissions {
		if !slices.Contains(allPermissions, permission) {
			return a, "Droit inconnu."
		}
	}
	if len(a.Permissions) == 0 {
		return a, "Choisissez au moins un droit."
	}
	if slices.Contains(a.Permissions, Refunds) && !slices.Contains(a.Permissions, Orders) {
		return a, "Rembourser demande aussi l’accès aux commandes."
	}
	kept := slices.DeleteFunc(slices.Clone(allPermissions), func(permission string) bool { return !slices.Contains(a.Permissions, permission) })
	return Access{Permissions: kept}, ""
}
