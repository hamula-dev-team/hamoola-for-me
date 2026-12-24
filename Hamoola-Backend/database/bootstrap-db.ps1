<#
.SYNOPSIS
    Bootstraps the Hamoola PostgreSQL 18 database with the self-contained SQL-First
    migrations for Administration, TransportRequests, Marketplace, and Finance modules.
.DESCRIPTION
    Applies numbered scripts under Hamoola-Backend/database/sql/ sequentially using
    psql with ON_ERROR_STOP=1. Optionally runs EF Core migrations for modules that
    ship Migrations/ directories once merged into the solution.
.PARAMETER ConnectionString
    PostgreSQL connection URI (e.g., postgresql://user:pass@localhost:5432/hamoola_db).
    Falls back to the HAMOOLA_DB_URL environment variable when omitted.
.PARAMETER ApplyEfMigrations
    When specified, also invokes `dotnet ef database update` for each EF-migrated
    module context discovered under Hamoola-Backend/Modules/.
.EXAMPLE
    $env:HAMOOLA_DB_URL = "postgresql://postgres:<password>@localhost:5432/hamoola_db"
    .\Hamoola-Backend\database\bootstrap-db.ps1
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $false)]
    [string]$ConnectionString,

    [Parameter(Mandatory = $false)]
    [switch]$ApplyEfMigrations,

    [Parameter(Mandatory = $false)]
    [switch]$SeedDevAccounts
)

$ErrorActionPreference = 'Stop'

if ([string]::IsNullOrWhiteSpace($ConnectionString)) {
    $ConnectionString = $env:HAMOOLA_DB_URL
}

if ([string]::IsNullOrWhiteSpace($ConnectionString)) {
    throw 'Missing PostgreSQL connection string. Pass -ConnectionString or set the HAMOOLA_DB_URL environment variable.'
}

$psqlCmd = Get-Command psql -ErrorAction SilentlyContinue
$psqlPath = if ($null -ne $psqlCmd) { $psqlCmd.Source } else { $null }
if ([string]::IsNullOrWhiteSpace($psqlPath)) {
    $discoveredPsql = Get-ChildItem -Path 'C:\Program Files\PostgreSQL\*\bin\psql.exe' -ErrorAction SilentlyContinue |
        Sort-Object FullName -Descending |
        Select-Object -First 1
    if ($null -ne $discoveredPsql) {
        $psqlPath = $discoveredPsql.FullName
    }
}
if ([string]::IsNullOrWhiteSpace($psqlPath)) {
    throw 'psql CLI was not found on PATH or under C:\Program Files\PostgreSQL\*\bin\. Install PostgreSQL client tools or add psql bin directory to PATH.'
}

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$sqlDir = Join-Path $scriptDir 'sql'
if (-not (Test-Path $sqlDir)) {
    throw "SQL directory not found: $sqlDir"
}

$sqlFiles = Get-ChildItem -Path $sqlDir -Filter '*.sql' | Sort-Object Name
if ($sqlFiles.Count -eq 0) {
    throw "No .sql migration scripts found under: $sqlDir"
}

Write-Host "Applying $($sqlFiles.Count) SQL-First scripts from $sqlDir ..." -ForegroundColor Cyan

foreach ($file in $sqlFiles) {
    Write-Host "  -> $($file.Name)" -ForegroundColor Gray
    & $psqlPath $ConnectionString -v ON_ERROR_STOP=1 -f $file.FullName
    if ($LASTEXITCODE -ne 0) {
        throw "SQL migration failed with exit code $LASTEXITCODE on file: $($file.Name)"
    }
}

Write-Host 'All SQL-First scripts applied successfully.' -ForegroundColor Green

if ($SeedDevAccounts) {
    $devSeedPath = Join-Path $scriptDir 'dev-seed-accounts.sql'
    if (Test-Path $devSeedPath) {
        Write-Host 'Applying local development login accounts (dev-seed-accounts.sql) ...' -ForegroundColor Yellow
        & $psqlPath $ConnectionString -v ON_ERROR_STOP=1 -f $devSeedPath
        if ($LASTEXITCODE -ne 0) {
            throw "Dev account seeder failed with exit code $LASTEXITCODE."
        }
        Write-Host 'Development login accounts seeded successfully.' -ForegroundColor Green
    }
    $devFinanceSeedPath = Join-Path $scriptDir 'dev-seed-finance-accounts.sql'
    if (Test-Path $devFinanceSeedPath) {
        Write-Host 'Applying local development finance accounts (dev-seed-finance-accounts.sql) ...' -ForegroundColor Yellow
        & $psqlPath $ConnectionString -v ON_ERROR_STOP=1 -f $devFinanceSeedPath
        if ($LASTEXITCODE -ne 0) {
            throw "Dev finance account seeder failed with exit code $LASTEXITCODE."
        }
        Write-Host 'Development finance accounts seeded successfully.' -ForegroundColor Green
    }
}

if ($ApplyEfMigrations) {
    $backendRoot = Split-Path -Parent $scriptDir
    $apiProject = Join-Path $backendRoot 'Hamoola.API\Hamoola.API.csproj'
    $modulesRoot = Join-Path $backendRoot 'Modules'

    $efModules = Get-ChildItem -Path $modulesRoot -Directory | ForEach-Object {
        $migrationDirs = Get-ChildItem -Path $_.FullName -Recurse -Directory -Filter 'Migrations' -ErrorAction SilentlyContinue
        if ($migrationDirs) {
            $csproj = Get-ChildItem -Path $_.FullName -Recurse -Filter '*.csproj' | Select-Object -First 1
            $dbCtx = Get-ChildItem -Path $_.FullName -Recurse -Filter '*DbContext.cs' | Where-Object { $_.Name -notlike 'I*DbContext.cs' } | Select-Object -First 1
            if ($csproj -and $dbCtx) {
                [PSCustomObject]@{
                    Module  = $_.Name
                    Project = $csproj.FullName
                    Context = [System.IO.Path]::GetFileNameWithoutExtension($dbCtx.Name)
                }
            }
        }
    }

    if (-not $efModules) {
        Write-Host 'No EF Core Migrations/ folders found in current modules; skipping EF update.' -ForegroundColor Yellow
        return
    }

    foreach ($mod in $efModules) {
        Write-Host "Applying EF Core migrations for $($mod.Module) ($($mod.Context)) ..." -ForegroundColor Cyan
        dotnet ef database update --project $mod.Project --startup-project $apiProject --context $mod.Context
        if ($LASTEXITCODE -ne 0) {
            throw "EF Core migration failed for module $($mod.Module) ($($mod.Context))."
        }
    }

    Write-Host 'All discovered EF Core migrations applied successfully.' -ForegroundColor Green
}
