#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_EXAMPLE="$BACKEND_ROOT/.env.example"
ENV_FILE="$BACKEND_ROOT/.env"
API_PROJ="$BACKEND_ROOT/Backend/Hamoola.API/Hamoola.API.csproj"

FORCE_REGEN="${1:-}"

if [[ ! -f "$ENV_EXAMPLE" ]]; then
  echo "Missing template file: $ENV_EXAMPLE" >&2
  exit 1
fi

if [[ ! -f "$ENV_FILE" ]]; then
  cp "$ENV_EXAMPLE" "$ENV_FILE"
  echo "Created local .env from .env.example."
fi

gen_key() {
  openssl rand -base64 32 | tr -d '\n'
}

CRYPTO_KEYS=(
  "IdentitySecurity__OtpHmacKey"
  "IdentitySecurity__OtpEncryptionKey"
  "IdentitySecurity__ProvisioningHmacKey"
  "RegistrationSecurity__HmacKey"
  "RegistrationSecurity__EncryptionKey"
  "IdentityTokens__SigningKey"
  "DocumentSecurity__PresignedUrlHmacKey"
)

generated_count=0
for key in "${CRYPTO_KEYS[@]}"; do
  current="$(grep -E "^${key}=" "$ENV_FILE" | head -n1 | cut -d'=' -f2- || true)"
  if [[ "$FORCE_REGEN" == "--force" || -z "$current" ]]; then
    val="$(gen_key)"
    if grep -qE "^${key}=" "$ENV_FILE"; then
      sed -i.bak "s|^${key}=.*|${key}=${val}|" "$ENV_FILE"
      rm -f "$ENV_FILE.bak"
    else
      echo "${key}=${val}" >> "$ENV_FILE"
    fi
    generated_count=$((generated_count + 1))
  fi
done

echo "Local .env verified ($generated_count cryptographic key(s) generated; secret values suppressed)."

if command -v dotnet >/dev/null 2>&1; then
  PG_USER="$(grep -E '^POSTGRES_USER=' "$ENV_FILE" | head -n1 | cut -d'=' -f2- || echo postgres)"
  PG_PASS="$(grep -E '^POSTGRES_PASSWORD=' "$ENV_FILE" | head -n1 | cut -d'=' -f2- || echo postgres_dev_password)"
  PG_DB="$(grep -E '^POSTGRES_DB=' "$ENV_FILE" | head -n1 | cut -d'=' -f2- || echo hamoola_dev)"
  PG_PORT="$(grep -E '^POSTGRES_HOST_PORT=' "$ENV_FILE" | head -n1 | cut -d'=' -f2- || echo 5434)"

  HOST_CONN="Host=localhost;Port=${PG_PORT};Database=${PG_DB};Username=${PG_USER};Password=${PG_PASS};"
  LOCAL_STORAGE="${XDG_DATA_HOME:-$HOME/.local/share}/Hamoola/storage/identity-documents"
  mkdir -p "$LOCAL_STORAGE"

  dotnet user-secrets set "ConnectionStrings:DefaultConnection" "$HOST_CONN" --project "$API_PROJ" >/dev/null
  dotnet user-secrets set "Storage:RootPath" "$LOCAL_STORAGE" --project "$API_PROJ" >/dev/null
  dotnet user-secrets set "IdentitySecurity:OtpKeyVersion" "v1" --project "$API_PROJ" >/dev/null
  dotnet user-secrets set "RegistrationSecurity:KeyVersion" "v1" --project "$API_PROJ" >/dev/null

  for key in "${CRYPTO_KEYS[@]}"; do
    val="$(grep -E "^${key}=" "$ENV_FILE" | head -n1 | cut -d'=' -f2-)"
    cfg_key="${key//__/:}"
    dotnet user-secrets set "$cfg_key" "$val" --project "$API_PROJ" >/dev/null
  done

  echo "Synchronized dotnet user-secrets for IDE/host runs (port $PG_PORT)."
fi
