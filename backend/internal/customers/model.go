// Package customers shows what the shop knows of each customer, account or guest.
package customers

import "time"

// Row is a line of the customer table. A customer is an e-mail: guests have no account,
// only orders placed with that address.
type Row struct {
	Email      string `json:"email" db:"email"`
	Name       string `json:"name" db:"name"`
	HasAccount bool   `json:"hasAccount" db:"has_account"`
	OrderCount int    `json:"orderCount" db:"order_count"`
	// KeptOrders leaves out cancelled and refunded ones.
	KeptOrders int       `json:"keptOrders" db:"kept_orders"`
	SpentCents int       `json:"spentCents" db:"spent_cents"`
	FirstSeen  time.Time `json:"firstSeen" db:"first_seen"`
	LastSeen   time.Time `json:"lastSeen" db:"last_seen"`
}

type Customer struct {
	Row
	BirthDate *string `json:"birthDate"`
	Gender    *string `json:"gender"`
	Phone     *string `json:"phone"`
	// PasswordConfirmed is null without a password: the customer signs in with Google, or never did.
	PasswordConfirmed *bool     `json:"passwordConfirmed"`
	Points            int       `json:"points"`
	Note              string    `json:"note"`
	Addresses         []Address `json:"addresses"`
	// Orders and Messages are the latest ones.
	Orders     []Order   `json:"orders"`
	Messages   []Message `json:"messages"`
	Reviews    []Review  `json:"reviews"`
	Favourites []Product `json:"favourites"`
	// Cart is the one saved from the customer's browser.
	Cart []CartLine `json:"cart"`
}

type Address struct {
	ID         string  `json:"id" db:"id"`
	FirstName  string  `json:"firstName" db:"first_name"`
	LastName   string  `json:"lastName" db:"last_name"`
	Phone      string  `json:"phone" db:"phone"`
	Line1      string  `json:"line1" db:"line1"`
	Line2      *string `json:"line2" db:"line2"`
	PostalCode string  `json:"postalCode" db:"postal_code"`
	City       string  `json:"city" db:"city"`
	Country    string  `json:"country" db:"country"`
	IsDefault  bool    `json:"isDefault" db:"is_default"`
}

type Order struct {
	ID         string    `json:"id" db:"id"`
	Number     int       `json:"number" db:"number"`
	Status     string    `json:"status" db:"status"`
	TotalCents int       `json:"totalCents" db:"total_cents"`
	CreatedAt  time.Time `json:"createdAt" db:"created_at"`
	// Guest orders carry an address typed freely: it may not be this customer's.
	Guest bool `json:"guest" db:"guest"`
}

type Message struct {
	ID        string    `json:"id" db:"id"`
	Subject   string    `json:"subject" db:"subject"`
	Status    string    `json:"status" db:"status"`
	CreatedAt time.Time `json:"createdAt" db:"created_at"`
}

type Review struct {
	ID           int       `json:"id" db:"id"`
	ProductTitle string    `json:"productTitle" db:"product_title"`
	Rating       int       `json:"rating" db:"rating"`
	Body         string    `json:"body" db:"body"`
	Hidden       bool      `json:"hidden" db:"hidden"`
	CreatedAt    time.Time `json:"createdAt" db:"created_at"`
}

type Product struct {
	Slug string `json:"slug" db:"slug"`
	// ID is empty once the product is gone.
	ID       string `json:"id" db:"id"`
	Title    string `json:"title" db:"title"`
	ImageURL string `json:"imageUrl" db:"image_url"`
}

type CartLine struct {
	Product
	ColorID  string `json:"colorId"`
	Quantity int    `json:"quantity"`
}
