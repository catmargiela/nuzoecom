// Package catalog manages products, variants, stock and collections.
package catalog

import "time"

type OptionValue struct {
	Name string `json:"name"`
	// Code is the storefront's identifier of the value ("rose"); Hex its swatch.
	Code string `json:"code"`
	Hex  string `json:"hex"`
}

type Option struct {
	Name   string        `json:"name"`
	Values []OptionValue `json:"values"`
}

type Variant struct {
	ID             string   `json:"id" db:"id"`
	OptionValues   []string `json:"optionValues" db:"option_values"`
	SKU            *string  `json:"sku" db:"sku"`
	Barcode        string   `json:"barcode" db:"barcode"`
	PriceCents     int      `json:"priceCents" db:"price_cents"`
	CompareAtCents *int     `json:"compareAtCents" db:"compare_at_cents"`
	CostCents      *int     `json:"costCents" db:"cost_cents"`
	WeightGrams    int      `json:"weightGrams" db:"weight_grams"`
	TrackInventory bool     `json:"trackInventory" db:"track_inventory"`
	AllowBackorder bool     `json:"allowBackorder" db:"allow_backorder"`
	Stock          int      `json:"stock" db:"stock"`
}

type Media struct {
	URL string `json:"url" db:"url"`
	Alt string `json:"alt" db:"alt"`
	// OptionValue limits the picture to one option value (a colour); empty for all.
	OptionValue string `json:"optionValue" db:"option_value"`
}

type Product struct {
	ID             string    `json:"id" db:"id"`
	Handle         string    `json:"handle" db:"handle"`
	Title          string    `json:"title" db:"title"`
	Tagline        string    `json:"tagline" db:"tagline"`
	Description    string    `json:"description" db:"description"`
	Highlights     []string  `json:"highlights" db:"highlights"`
	Status         string    `json:"status" db:"status"`
	ProductType    string    `json:"productType" db:"product_type"`
	Vendor         string    `json:"vendor" db:"vendor"`
	Tags           []string  `json:"tags" db:"tags"`
	SEOTitle       string    `json:"seoTitle" db:"seo_title"`
	SEODescription string    `json:"seoDescription" db:"seo_description"`
	Options        []Option  `json:"options" db:"options"`
	Version        int       `json:"version" db:"version"`
	CreatedAt      time.Time `json:"createdAt" db:"created_at"`
	UpdatedAt      time.Time `json:"updatedAt" db:"updated_at"`
	Variants       []Variant `json:"variants" db:"-"`
	Media          []Media   `json:"media" db:"-"`
	CollectionIDs  []string  `json:"collectionIds" db:"-"`
}

// ProductInput is the whole product as edited: what is left out is removed.
type ProductInput struct {
	// Version is the one being edited; ignored on creation.
	Version        int            `json:"version"`
	Handle         string         `json:"handle"`
	Title          string         `json:"title"`
	Tagline        string         `json:"tagline"`
	Description    string         `json:"description"`
	Highlights     []string       `json:"highlights"`
	Status         string         `json:"status"`
	ProductType    string         `json:"productType"`
	Vendor         string         `json:"vendor"`
	Tags           []string       `json:"tags"`
	SEOTitle       string         `json:"seoTitle"`
	SEODescription string         `json:"seoDescription"`
	Options        []Option       `json:"options"`
	Variants       []VariantInput `json:"variants"`
	Media          []Media        `json:"media"`
	CollectionIDs  []string       `json:"collectionIds"`
}

type VariantInput struct {
	// ID is empty for a new variant.
	ID             string   `json:"id"`
	OptionValues   []string `json:"optionValues"`
	SKU            string   `json:"sku"`
	Barcode        string   `json:"barcode"`
	PriceCents     int      `json:"priceCents"`
	CompareAtCents *int     `json:"compareAtCents"`
	CostCents      *int     `json:"costCents"`
	WeightGrams    int      `json:"weightGrams"`
	TrackInventory bool     `json:"trackInventory"`
	AllowBackorder bool     `json:"allowBackorder"`
	// InitialStock only counts for a new variant; later changes go through inventory adjustments.
	InitialStock int `json:"initialStock"`
}

// ProductRow is a line of the product table.
type ProductRow struct {
	ID            string    `json:"id" db:"id"`
	Handle        string    `json:"handle" db:"handle"`
	Title         string    `json:"title" db:"title"`
	Status        string    `json:"status" db:"status"`
	ProductType   string    `json:"productType" db:"product_type"`
	Vendor        string    `json:"vendor" db:"vendor"`
	ImageURL      string    `json:"imageUrl" db:"image_url"`
	VariantCount  int       `json:"variantCount" db:"variant_count"`
	Stock         int       `json:"stock" db:"stock"`
	TracksStock   bool      `json:"tracksStock" db:"tracks_stock"`
	MinPriceCents int       `json:"minPriceCents" db:"min_price_cents"`
	UpdatedAt     time.Time `json:"updatedAt" db:"updated_at"`
}

type Collection struct {
	ID           string    `json:"id" db:"id"`
	Handle       string    `json:"handle" db:"handle"`
	Title        string    `json:"title" db:"title"`
	Description  string    `json:"description" db:"description"`
	ImageURL     string    `json:"imageUrl" db:"image_url"`
	Published    bool      `json:"published" db:"published"`
	Version      int       `json:"version" db:"version"`
	ProductCount int       `json:"productCount" db:"product_count"`
	UpdatedAt    time.Time `json:"updatedAt" db:"updated_at"`
}

type CollectionDetail struct {
	Collection
	ProductIDs []string `json:"productIds"`
}

type CollectionInput struct {
	// Version is the one being edited; ignored on creation.
	Version     int    `json:"version"`
	Handle      string `json:"handle"`
	Title       string `json:"title"`
	Description string `json:"description"`
	ImageURL    string `json:"imageUrl"`
	Published   bool   `json:"published"`
	// ProductIDs in display order.
	ProductIDs []string `json:"productIds"`
}

type InventoryRow struct {
	VariantID      string   `json:"variantId" db:"variant_id"`
	ProductID      string   `json:"productId" db:"product_id"`
	ProductTitle   string   `json:"productTitle" db:"product_title"`
	OptionValues   []string `json:"optionValues" db:"option_values"`
	SKU            *string  `json:"sku" db:"sku"`
	TrackInventory bool     `json:"trackInventory" db:"track_inventory"`
	AllowBackorder bool     `json:"allowBackorder" db:"allow_backorder"`
	Stock          int      `json:"stock" db:"stock"`
}

type AdjustmentInput struct {
	VariantID string `json:"variantId"`
	// Mode "delta" adds Quantity (may be negative); "set" replaces the stock.
	Mode     string `json:"mode"`
	Quantity int    `json:"quantity"`
	Reason   string `json:"reason"`
	Note     string `json:"note"`
}

type Adjustment struct {
	ID         int64     `json:"id" db:"id"`
	Delta      int       `json:"delta" db:"delta"`
	StockAfter int       `json:"stockAfter" db:"stock_after"`
	Reason     string    `json:"reason" db:"reason"`
	Note       string    `json:"note" db:"note"`
	StaffEmail string    `json:"staffEmail" db:"staff_email"`
	CreatedAt  time.Time `json:"createdAt" db:"created_at"`
}
