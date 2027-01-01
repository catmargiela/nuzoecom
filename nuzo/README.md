# NUZO — storefront

Website of NUZO, beauty storage brand ("Rangement & Beauté"). Next.js 16 App Router,
React 19, Tailwind CSS v4, Bun.

```bash
bun install
bun run dev      # http://localhost:3000
bun run build    # production build, every page is prerendered
bun run lint
TEST_DATABASE_URL=postgres://… bun run test  # throwaway database, migrated by the backend
```

## Pages

| Route | Content |
| --- | --- |
| `/` | Home page, built from the mockup: hero, category arches, "Nos essentiels", packaging block, commitments |
| `/boutique` and `/boutique/[categorie]` | Catalog, filtered by category (rangements, miroirs, accessoires) |
| `/collections/[collection]` | Curated selections (nouveautes, essentiels) |
| `/produits/[slug]` | Product page: gallery, colour, quantity, add to cart, favourites |
| `/a-propos` | Brand story |
| `/compte` | Favourites (stored in the browser) |

Cart and favourites live in `localStorage` (`lib/store/persistent-store.ts`). Online payment
is not wired yet: the cart ends with an "order by e-mail" button that pre-fills the order.

## Editing the content

- **Products, prices, photos, stock and collections**: in the back office (`admin/`), read from the
  database by `lib/catalog/` and shown within a minute or two. Photos go through `/media`, which needs
  `STAFF_API_URL` (address of the Go API).
- `lib/catalog/code-products.ts` is the former catalog: shown at build time and when the database cannot be read.
- **Contact e-mail, shipping fee, free-shipping threshold, delivery time, announcement bar**: the back office
  (Réglages), read by `lib/settings/` and shown within a minute or two.
- **Discount codes**: the back office (Réductions), applied by `lib/discounts/`. Every total comes from
  `lib/checkout/totals.ts`; payment is refused when it is not the one on screen (`lib/checkout/quote.ts`).
- **Palette and fonts**: `app/globals.css` (`@theme`) and `app/layout.tsx`.
