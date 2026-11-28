#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

DB_NAME="${1:-hamoola_dev}"
PG_HOST="${PG_HOST:-localhost}"
PG_PORT="${PG_PORT:-5434}"
PG_USER="${PG_USER:-postgres}"
PG_PASS="${PG_PASS:-postgres_dev_password}"
CONN="${ConnectionStrings__DefaultConnection:-Host=${PG_HOST};Port=${PG_PORT};Database=${DB_NAME};Username=${PG_USER};Password=${PG_PASS};}"

dotnet build "$BACKEND_ROOT/Hamoola.slnx"

apply_module() {
  local name="$1"
  local proj="$2"
  local ctx="$3"
  echo "Applying EF Core migrations for $name ($ctx) -> Database '$DB_NAME'..."
  dotnet ef database update \
    --project "$proj" \
    --startup-project "$proj" \
    --context "$ctx" \
    --connection "$CONN" \
    --no-build
}

apply_module "Identity" "$BACKEND_ROOT/Backend/Modules/Identity/Hamoola.Identity.csproj" "ApplicationIdentityDbContext"
apply_module "UserManagement" "$BACKEND_ROOT/Backend/Modules/UserManagement/Hamoola.UserManagement.csproj" "UserManagementDbContext"
apply_module "Administration" "$BACKEND_ROOT/Backend/Modules/Administration/Hamoola.Administration.csproj" "AdministrationDbContext"
apply_module "TransportResources" "$BACKEND_ROOT/Backend/Modules/TransportResources/Hamoola.TransportResources.csproj" "TransportResourcesDbContext"

echo "All 4 module migrations applied cleanly to '$DB_NAME'."
