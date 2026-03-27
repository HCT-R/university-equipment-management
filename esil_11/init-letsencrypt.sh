#!/bin/sh
# init-letsencrypt.sh — First-time SSL cert provisioning
# Usage: chmod +x init-letsencrypt.sh && ./init-letsencrypt.sh
#
# Prerequisites:  docker compose is available and .env has DOMAIN set.

set -e

# Load .env
if [ -f .env ]; then
  export $(grep -v '^#' .env | xargs)
fi

DOMAIN="${DOMAIN:?Set DOMAIN in .env}"
EMAIL="${CERTBOT_EMAIL:-admin@$DOMAIN}"
STAGING="${CERTBOT_STAGING:-0}"            # set to 1 for testing against staging CA
DATA_PATH="./certbot"

echo "==> Creating directories..."
mkdir -p "$DATA_PATH/conf" "$DATA_PATH/www"

echo "==> Downloading recommended TLS parameters..."
if [ ! -f "$DATA_PATH/conf/options-ssl-nginx.conf" ]; then
  curl -s https://raw.githubusercontent.com/certbot/certbot/master/certbot-nginx/certbot_nginx/_internal/tls_configs/options-ssl-nginx.conf \
    > "$DATA_PATH/conf/options-ssl-nginx.conf"
fi
if [ ! -f "$DATA_PATH/conf/ssl-dhparams.pem" ]; then
  curl -s https://raw.githubusercontent.com/certbot/certbot/master/certbot/certbot/ssl-dhparams.pem \
    > "$DATA_PATH/conf/ssl-dhparams.pem"
fi

echo "==> Creating dummy certificate for $DOMAIN..."
mkdir -p "$DATA_PATH/conf/live/$DOMAIN"
openssl req -x509 -nodes -newkey rsa:4096 -days 1 \
  -keyout "$DATA_PATH/conf/live/$DOMAIN/privkey.pem" \
  -out "$DATA_PATH/conf/live/$DOMAIN/fullchain.pem" \
  -subj "/CN=$DOMAIN" 2>/dev/null

echo "==> Starting nginx with dummy cert..."
docker compose -f docker-compose.yml -f docker-compose.ssl.yml up -d web

echo "==> Deleting dummy certificate..."
rm -rf "$DATA_PATH/conf/live/$DOMAIN"

echo "==> Requesting real certificate from Let's Encrypt..."
STAGING_ARG=""
if [ "$STAGING" = "1" ]; then
  STAGING_ARG="--staging"
fi

docker compose -f docker-compose.yml -f docker-compose.ssl.yml run --rm certbot \
  certonly --webroot -w /var/www/certbot \
  $STAGING_ARG \
  --email "$EMAIL" \
  --agree-tos \
  --no-eff-email \
  -d "$DOMAIN"

echo "==> Reloading nginx with real certificate..."
docker compose -f docker-compose.yml -f docker-compose.ssl.yml exec web nginx -s reload

echo "==> Done! SSL is configured for $DOMAIN"
