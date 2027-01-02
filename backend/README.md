# NUZO — backend

Go API of the shop: back office (`/api/admin/*`) and storefront (`/api/store/*`).

```bash
docker compose up -d --wait
export DATABASE_URL=postgres://nuzo@127.0.0.1:5436/nuzo COOKIE_SECURE=false
go run ./cmd/nuzo migrate
go run ./cmd/nuzo seed ../nuzo/assets/images      # former catalog, empty database only
go run ./cmd/nuzo sync ../nuzo/assets/images      # preview of what the code has and the catalog lacks; add `apply` to do it
go run ./cmd/nuzo admin you@example.com "Your name"  # asks for the password
go run ./cmd/nuzo serve                           # http://127.0.0.1:8080

TEST_DATABASE_URL=$DATABASE_URL go test -race ./...  # skipped without the variable
```

| Variable | Default | |
| --- | --- | --- |
| `DATABASE_URL` | required | Postgres |
| `ADDR` | `127.0.0.1:8080` | listening address |
| `MEDIA_DIR` | `var/media` | uploaded images |
| `COOKIE_SECURE` | `true` | `false` only for plain HTTP in development |
| `TRUST_PROXY` | `false` | `true` behind a proxy that sets `X-Forwarded-For` |
| `HTTP_TIMEOUT` | `60s` | longest time to read a request and to answer it |
| `ADMIN_DIR` | | built interface (`../admin/dist`), served at `/`; empty: API alone |
| `SITE_URL` | | storefront's address, for links in e-mails; when the first `ADMIN_URL` is on the same host or a subdomain of it, a session opened here is also the staff member's session on the shop (`internal/staff/shop.go`) |
| `STRIPE_SECRET_KEY` | | without it, refunds are refused |
| `RESEND_API_KEY`, `EMAIL_FROM` | | without them, e-mails wait in the outbox |
| `ADMIN_URL` | `http://localhost:8080,http://localhost:5180` | addresses of the back office; passkeys belong to the first one's host name (use `localhost`, not `127.0.0.1`) |

VS Code: open the repository root, press F5 (`Backend: serve`), then send the requests of `requests.http`.

The migrations here own the database schema from now on: `bun run db:migrate` (Drizzle, in
`nuzo/`) only serves to bring an older storefront database up to date before the first
`nuzo migrate`, and fails on a database created by this backend.

## Endpoints

| Route | |
| --- | --- |
| `POST` `GET` `DELETE /api/admin/session` | sign in, current account, sign out |
| `PUT /api/admin/session/password` | `password` (the current one), `next`; ends the other sessions |
| `GET` `POST /api/admin/staff` | the team; create an account (`email`, `name`, `owner`, `permissions`): its first password is answered once |
| `PUT /api/admin/staff/{id}/access` | `owner`, `permissions`; applies from the next request on |
| `POST /api/admin/staff/{id}/reset` | new first password, passkey forgotten, sessions ended |
| `PUT /api/admin/staff/{id}/disabled` | `disabled`; like the three above, needs the `password` of whoever asks, and another account than theirs |
| `GET` `POST /api/admin/products` | list (`q`, `status`, `type`, `collection`, `sort`, `page`, `limit`), create |
| `GET` `PUT` `DELETE /api/admin/products/{id}` | `PUT` replaces the product; send its `version`, 409 if it is stale |
| `POST /api/admin/products/{id}/duplicate` | copy as a draft |
| `POST /api/admin/products/bulk` | `activate`, `draft`, `archive`, `delete` |
| `GET /api/admin/products/export.csv` | one line per variant, same filters as the list, 5000 rows at most |
| `POST /api/admin/products/import` | that file back (multipart `file`, `apply`), see below |
| `GET` `POST /api/admin/collections`, `GET` `PUT` `DELETE /{id}` | collections and their products, in order; `PUT` needs `version` too |
| `GET /api/admin/inventory` | variants and stock (`q`, `maxStock`) |
| `POST /api/admin/inventory/adjustments` | `delta` or `set`, with a reason |
| `GET /api/admin/inventory/{variantId}/adjustments` | history |
| `GET /api/admin/inventory/export.csv`, `POST /inventory/import` | the same for the stock (`file`, `reason`, `apply`) |
| `GET /api/admin/overview` | sales of the last 30 days, what is waiting |
| `GET /api/admin/orders`, `/orders/{id}` | list (`q`, `status` comma-separated), detail |
| `GET /api/admin/orders/export.csv` | same filters, 5000 rows at most |
| `POST /api/admin/orders/prepare` | `ids` (100 at most): starts the preparation of those still waiting, answers how many `changed` |
| `GET /api/admin/orders/selection?ids=` | several orders in full, for the packing slips |
| `POST /api/admin/orders/{id}/status` | `from`, `to`, `note` (sent to the customer), `carrier`, `trackingNumber`; `confirmRefunded` to accept a partial refund |
| `PUT /api/admin/orders/{id}/note` | private note |
| `POST /api/admin/orders/{id}/refunds` | full or partial, through Stripe; keep the same `id` (UUID) when retrying |
| `POST /api/admin/orders/{id}/refunds/{refund}/check` | after a 502: ask Stripe what happened, without sending money |
| `POST /api/admin/orders/{id}/refunds/{refund}/send` | send it again if Stripe never got it |
| `POST /api/admin/orders/{id}/refunds/{refund}/abandon` | give it up after 10 minutes; `checkedOnStripe` when Stripe cannot be asked |
| `GET` `POST /api/admin/discounts`, `GET` `PUT` `DELETE /{id}` | discount codes (`percentage`, `fixed_amount`, `free_shipping`), with their uses; list filters `q`, `status`; `PUT` needs `version` |
| `GET` `PUT /api/admin/settings` | contact e-mail, shipping fee, free-shipping threshold, delivery time, announcement bar; `PUT` needs `version` |
| `GET /api/admin/analytics` | report over `days` (7, 30 or 90): sales, new and returning customers, top products |
| `GET /api/admin/customers`, `/customers/detail?email=` | accounts and guests (`q`, `segment`); everything known about one |
| `GET /api/admin/customers/export.csv` | same filters, 5000 rows at most |
| `PUT /api/admin/customers/note` | `email`, `note`: private note |
| `GET /api/admin/messages`, `/messages/{id}` | messages sent from the customer area (`q`, `status`) |
| `POST /api/admin/messages/{id}/reply`, `PUT /messages/{id}/closed` | one answer, also sent by e-mail; close or reopen |
| `GET /api/admin/reviews`, `PUT /reviews/{id}/hidden` | product reviews (`q`, `status`); a hidden one leaves the shop within minutes |
| `GET /api/admin/failed-checkouts` | payments that could not become orders |
| `GET /api/admin/emails`, `POST /emails/{id}/resend` | outbox |
| `POST /api/admin/files` | image upload (multipart `file`), returns its URL |
| `GET /api/store/products`, `/products/{handle}`, `/collections` | public, active products only |
| `GET /media/{name}`, `GET /healthz` | images, health |

An owner can do everything and is the only one to manage the team. Other accounts have `permissions`
among `orders`, `refunds` (with `orders`), `products`, `customers`, `discounts`, `analytics` and
`settings`; `internal/staff/permissions.go` says which routes each one opens. A route missing there
is for owners only. Answers sent to customers (in `/emails`) and customers'
addresses (in `/reviews`) also need `customers`. Elsewhere the answer is 403 `forbidden`. Accounts made with `nuzo admin` are owners.

Imports answer what they change (`created`, `updated`, `unchanged`, `changes`, `ignoredColumns`). Without
`apply=true` they only say it: the same transaction is undone. They are all or nothing, with errors by
line number in `fields`, and never delete anything. Products go by `Identifiant` (the handle), variants by
their option values; a missing column changes nothing, an empty cell empties an optional field. A stock
line is refused when `Stock actuel` no longer matches: something was sold since the export. Likewise for a product whose `Version` has moved.

Errors: `{"error": {"code", "message", "fields"}}`. Amounts are in cents.
