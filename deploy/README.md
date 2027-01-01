# Deployment

The shop runs on the VPS (`ssh danilov`) in `/opt/nuzo`, behind the host's Caddy.

| Container | Role | Reachable from |
| --- | --- | --- |
| `web` | storefront (Next.js) | the internet, through Caddy → `127.0.0.1:4880` |
| `api` | back office: Go API and interface (`admin/`) | `admin.<domain>` once the domain is set; the VPS, `127.0.0.1:4881` |
| `postgres` | Postgres 18, volume `nuzo_pgdata` | the other containers only |
| `migrate` | applies the missing migrations, then stops | |

```bash
deploy/deploy.sh                          # send the working tree, build on the VPS, restart
```

## Settings

`/opt/nuzo/.env` on the VPS, never in git. After a change: `cd /opt/nuzo && docker compose up -d`.

- `SITE_URL`: public address, without a final slash.
- `POSTGRES_PASSWORD`, `AUTH_SECRET`: generated on the server. Postgres keeps the first password: changing it here is not enough.
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`: payment. Webhook address: `<SITE_URL>/api/stripe/webhook`, events
  `checkout.session.completed` and `checkout.session.async_payment_succeeded`.
- `RESEND_API_KEY`, `EMAIL_FROM`: e-mails, including the one confirming a new account. The address must belong to a domain verified at resend.com.
- `ADMIN_URL`: address of the back office, without a final slash. Passkeys belong to it: changing it means resetting every account.
- `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`: Google sign-in. Redirect address: `<SITE_URL>/api/auth/callback/google`.

## Moving to the real domain

1. At the registrar, three `A` records to the VPS's address: the bare domain, `www` and `admin`. Remove any other `A` or `AAAA` of these names.
2. `deploy/domain.sh nuzostore.com`: checks the DNS, then changes Caddy and `SITE_URL`. It changes nothing while the DNS is not ready.
3. Change the addresses declared at Stripe and Google.

## Back-office accounts

```bash
ssh -t danilov docker exec -it nuzo-api-1 /nuzo admin <e-mail> "<name>"   # asks for the password
```

The first sign-in creates the passkey asked for afterwards. Lost device or password: run the same command again,
it resets both.

## Catalog

The shop reads products, prices, photos and stock from the back office's tables; a change shows within a minute or two.
What the code's former catalog has and the database lacks (photos, colours) is added once, after reading the preview:

```bash
cd /opt/nuzo && images="$PWD/releases/<tag>/nuzo/assets/images:/images:ro"
docker compose run --rm -v "$images" api sync /images         # preview, changes nothing
docker compose run --rm -v "$images" api sync /images apply
```

Run before the new shop goes live, otherwise it shows the former version of these products.

## Backups

Every night at 03:45 UTC, `/opt/nuzo/backup.sh` writes the database, the uploaded images and `.env` to `/opt/nuzo/backups`
(30 days kept, log in `/var/log/nuzo-backup.log`). They stay on the VPS: copy them elsewhere to survive its loss.

```bash
cd /opt/nuzo && docker compose stop web api
docker compose exec -T postgres pg_restore -U nuzo -d nuzo --clean --if-exists --single-transaction < backups/db-<date>.dump
docker run --rm -i -v nuzo_media:/backup-media:nocopy postgres:18-alpine tar -xz -C /backup-media < backups/media-<date>.tar.gz
docker compose up -d
```

## Going back

Set `NUZO_TAG` in `.env` to a previous tag (`docker images nuzo-web`), then `docker compose up -d`. Migrations are not undone.

Before going back to a version older than migration 0011, disable in the back office every account
that is not an owner: that version knows no permissions and would give them everything.
