# NUZO — storefront

Website of NUZO, beauty storage brand ("Rangement & Beauté"). Next.js 16 App Router,
React 19, Tailwind CSS v4, Bun.

```bash
bun install
bun run dev      # http://localhost:3000
bun run build    # production build, every page is prerendered
bun run lint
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

- **Products**: `lib/catalog/products.ts` (name, price in cents, colours, texts, images).
- **Categories and collections**: `lib/catalog/categories.ts`.
- **Colours**: `lib/catalog/colors.ts`.
- **Contact e-mail, free-shipping threshold, announcement bar**: `lib/site.ts`.
- **Palette and fonts**: `app/globals.css` (`@theme`) and `app/layout.tsx`.

## Images

`assets/images/` holds crops of the mockup, used as placeholders. They are low resolution
(about 220 px wide for the product cards): replace them with real product photos of at least
1200 px wide, keeping the same file names, or point `lib/catalog/*.ts` to new files.
