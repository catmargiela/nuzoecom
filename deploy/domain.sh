#!/usr/bin/env bash
# Moves the shop to its own domain, once the DNS points to the VPS. Can be run again.
# usage: deploy/domain.sh nuzostore.com [ssh-host]
set -euo pipefail
domain=${1:?usage: deploy/domain.sh <domain> [ssh-host]}
host=${2:-danilov}
[[ $domain =~ ^[a-z0-9-]+(\.[a-z0-9-]+)+$ ]] || { echo "invalid domain" >&2; exit 1; }

ssh "$host" bash -s -- "$domain" <<'REMOTE'
set -euo pipefail
domain=$1
ip=$(ip -4 route get 1.1.1.1 | grep -oP 'src \K\S+')
lookup() { curl -fsS "https://cloudflare-dns.com/dns-query?name=$1&type=$2" -H 'accept: application/dns-json' | python3 -c "
import json, sys
print(' '.join(a['data'] for a in json.load(sys.stdin).get('Answer', []) if a['type'] == {'A': 1, 'AAAA': 28}['$2']))"; }
ready=1
for name in "$domain" "www.$domain" "admin.$domain"; do
  v4=$(lookup "$name" A); v6=$(lookup "$name" AAAA)
  if [ "$v4" != "$ip" ] || [ -n "$v6" ]; then
    echo "$name: A=${v4:-none} AAAA=${v6:-none} (expected A=$ip and no AAAA)"
    ready=0
  fi
done
[ "$ready" = 1 ] || { echo "The DNS is not ready: nothing was changed." >&2; exit 1; }

file=/etc/caddy/Caddyfile
backup=/root/Caddyfile.avant-nuzo-domaine-$(date +%Y%m%d%H%M%S)
cp -p "$file" "$backup"
python3 - "$file" "$domain" > /root/Caddyfile.nuzo-new <<'PY'
import re, sys
text, domain = open(sys.argv[1]).read(), sys.argv[2]
# The shop's part is the last of the file, from its comment to the end of its blocks.
pattern = re.compile(r"\n# Boutique NUZO .*?(?:\n# fin NUZO\n|\Z)", re.S)
if len(pattern.findall(text)) != 1:
    sys.exit("the NUZO part of the Caddyfile was not found exactly once")
part = f"""
# Boutique NUZO (stack /opt/nuzo) : boutique sur 127.0.0.1:4880, administration sur 127.0.0.1:4881.
{domain} {{
	encode zstd gzip
	reverse_proxy 127.0.0.1:4880
	header {{
		# À retirer à l'ouverture de la boutique (ici et dans deploy/domain.sh).
		X-Robots-Tag "noindex, nofollow"
		-Server
	}}
}}
www.{domain}, srv2055492.hstgr.cloud {{
	redir https://{domain}{{uri}} 308
}}
admin.{domain} {{
	encode zstd gzip
	reverse_proxy 127.0.0.1:4881
	header {{
		Strict-Transport-Security "max-age=31536000"
		X-Content-Type-Options "nosniff"
		-Server
	}}
}}
# fin NUZO
"""
sys.stdout.write(pattern.sub(lambda _: part, text))
PY
caddy validate --adapter caddyfile --config /root/Caddyfile.nuzo-new >/dev/null 2>&1 || { echo "Caddy refuses the new file: nothing was changed." >&2; exit 1; }
cat /root/Caddyfile.nuzo-new > "$file"; rm /root/Caddyfile.nuzo-new
systemctl reload caddy
echo "Caddy reloaded (previous file: $backup)"
cd /opt/nuzo
sed -i -e "s|^SITE_URL=.*|SITE_URL=https://$domain|" -e "/^ADMIN_URL=/d" .env
echo "ADMIN_URL=https://admin.$domain" >> .env
docker compose up -d </dev/null
REMOTE

for address in "https://$domain/" "https://www.$domain/" "https://admin.$domain/healthz"; do
  curl -s -o /dev/null --retry 20 --retry-all-errors --retry-delay 3 -w "$address %{http_code}\n" "$address"
done
echo "Now change the addresses declared at Stripe (webhook) and Google (redirect): see deploy/README.md"
