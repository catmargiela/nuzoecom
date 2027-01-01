// Package orders manages paid orders: status, shipping, returns and refunds.
package orders

import "time"

type Status = string

const (
	paid            Status = "paid"
	processing      Status = "processing"
	shipped         Status = "shipped"
	delivered       Status = "delivered"
	returnRequested Status = "return_requested"
	returned        Status = "returned"
	refunded        Status = "refunded"
	cancelled       Status = "cancelled"
)

// next lists the statuses reachable from each one, so that an order cannot, say, be
// delivered before it is shipped.
var next = map[Status][]Status{
	paid:       {processing, cancelled},
	processing: {shipped, cancelled},
	shipped:    {delivered, returnRequested},
	delivered:  {returnRequested},
	// Back to delivered: return refused. The 14 days still count from the first delivery.
	returnRequested: {returned, delivered},
	returned:        {refunded},
	refunded:        {},
	cancelled:       {refunded},
}

var labels = map[Status]string{
	paid: "Payée", processing: "En préparation", shipped: "Expédiée", delivered: "Livrée",
	returnRequested: "Retour demandé", returned: "Retour reçu", refunded: "Remboursée", cancelled: "Annulée",
}

// Row is a line of the order table.
type Row struct {
	ID            string    `json:"id" db:"id"`
	Number        int       `json:"number" db:"number"`
	Status        Status    `json:"status" db:"status"`
	CustomerName  string    `json:"customerName" db:"customer_name"`
	Email         string    `json:"email" db:"email"`
	ItemCount     int       `json:"itemCount" db:"item_count"`
	TotalCents    int       `json:"totalCents" db:"total_cents"`
	RefundedCents int       `json:"refundedCents" db:"refunded_cents"`
	CreatedAt     time.Time `json:"createdAt" db:"created_at"`
}

type Order struct {
	ID                 string  `json:"id" db:"id"`
	Number             int     `json:"number" db:"number"`
	Status             Status  `json:"status" db:"status"`
	AccountEmail       *string `json:"accountEmail" db:"account_email"`
	Email              string  `json:"email" db:"email"`
	CustomerName       string  `json:"customerName" db:"customer_name"`
	Phone              *string `json:"phone" db:"phone"`
	ShippingLine1      string  `json:"shippingLine1" db:"shipping_line1"`
	ShippingLine2      *string `json:"shippingLine2" db:"shipping_line2"`
	ShippingPostalCode string  `json:"shippingPostalCode" db:"shipping_postal_code"`
	ShippingCity       string  `json:"shippingCity" db:"shipping_city"`
	ShippingCountry    string  `json:"shippingCountry" db:"shipping_country"`
	SubtotalCents      int     `json:"subtotalCents" db:"subtotal_cents"`
	ShippingCents      int     `json:"shippingCents" db:"shipping_cents"`
	// DiscountCents is taken off the subtotal; a code for free shipping leaves it at 0.
	DiscountCode    *string   `json:"discountCode" db:"discount_code"`
	DiscountCents   int       `json:"discountCents" db:"discount_cents"`
	TotalCents      int       `json:"totalCents" db:"total_cents"`
	Currency        string    `json:"currency" db:"currency"`
	Carrier         *string   `json:"carrier" db:"carrier"`
	TrackingNumber  *string   `json:"trackingNumber" db:"tracking_number"`
	AdminNote       *string   `json:"adminNote" db:"admin_note"`
	PaymentIntentID *string   `json:"paymentIntentId" db:"stripe_payment_intent_id"`
	CreatedAt       time.Time `json:"createdAt" db:"created_at"`
	UpdatedAt       time.Time `json:"updatedAt" db:"updated_at"`
	Items           []Item    `json:"items" db:"-"`
	Events          []Event   `json:"events" db:"-"`
	Refunds         []Refund  `json:"refunds" db:"-"`
	// NextStatuses are the moves allowed now; RefundableCents what can still be given back.
	NextStatuses    []Status `json:"nextStatuses" db:"-"`
	RefundableCents int      `json:"refundableCents" db:"-"`
}

type Item struct {
	ID          string `json:"id" db:"id"`
	ProductSlug string `json:"productSlug" db:"product_slug"`
	ColorID     string `json:"colorId" db:"color_id"`
	Name        string `json:"name" db:"name"`
	UnitCents   int    `json:"unitCents" db:"unit_cents"`
	Quantity    int    `json:"quantity" db:"quantity"`
	// ImageURL is the product's picture as it is now; empty once the product is gone.
	ImageURL string `json:"imageUrl" db:"image_url"`
}

type Event struct {
	ID     string `json:"id" db:"id"`
	Status Status `json:"status" db:"status"`
	// Note is shown to the customer.
	Note       *string   `json:"note" db:"note"`
	StaffEmail *string   `json:"staffEmail" db:"staff_email"`
	CreatedAt  time.Time `json:"createdAt" db:"created_at"`
}

type Refund struct {
	ID          string    `json:"id" db:"id"`
	AmountCents int       `json:"amountCents" db:"amount_cents"`
	Status      string    `json:"status" db:"status"`
	ErrorCode   string    `json:"errorCode" db:"error_code"`
	Note        string    `json:"note" db:"note"`
	StaffEmail  string    `json:"staffEmail" db:"staff_email"`
	CreatedAt   time.Time `json:"createdAt" db:"created_at"`
}

type StatusInput struct {
	// From is the status the form showed: a change made meanwhile is a conflict.
	From           Status `json:"from"`
	To             Status `json:"to"`
	Note           string `json:"note"`
	Carrier        string `json:"carrier"`
	TrackingNumber string `json:"trackingNumber"`
	// ConfirmRefunded accepts "refunded" without a full refund made here: partial on
	// purpose, or done in the Stripe dashboard.
	ConfirmRefunded bool `json:"confirmRefunded"`
}

type RefundInput struct {
	// ID is a UUID made by the caller for this refund, kept when it retries.
	ID          string `json:"id"`
	AmountCents int    `json:"amountCents"`
	// Note is internal.
	Note string `json:"note"`
}

type FailedCheckout struct {
	StripeSessionID string    `json:"stripeSessionId" db:"stripe_session_id"`
	Reason          string    `json:"reason" db:"reason"`
	CreatedAt       time.Time `json:"createdAt" db:"created_at"`
}
