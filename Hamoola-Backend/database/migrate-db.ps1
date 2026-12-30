<#
.SYNOPSIS
    Applies and tracks incremental idempotent SQL migrations under Hamoola-Backend/database/sql/migrations/.
.DESCRIPTION
    Maintains the `public.hamoola_sql_migrations` ledger table (filename, checksum_sha256, applied_at, applied_by).
    Supports -CheckOnly to audit pending/mismatched migrations without mutating the database, and -MarkApplied to
    baseline already-applied idempotent scripts.
.EXAMPLE
    .\Hamoola-Backend\database\migrate-db.ps1 -ConnectionString "postgresql://postgres:<pass>@localhost:5432/hamoola" -CheckOnly
    .\Hamoola-Backend\database\migrate-db.ps1 -ConnectionString $env:HAMOOLA_DB_URL
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $false)]
    [string]$ConnectionString,

    [Parameter(Mandatory = $false)]
    [switch]$CheckOnly,

    [Parameter(Mandatory = $false)]
    [string[]]$MarkApplied,

    [Parameter(Mandatory = $false)]
    [string]$AppliedBy = $env:USERNAME
)

$ErrorActionPreference = 'Stop'

if ([string]::IsNullOrWhiteSpace($ConnectionString)) {
    $ConnectionString = $env:HAMOOLA_DB_URL
}

if ([string]::IsNullOrWhiteSpace($ConnectionString)) {
    throw 'Missing PostgreSQL connection string. Pass -ConnectionString or set $env:HAMOOLA_DB_URL.'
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
    throw 'psql CLI was not found on PATH or under C:\Program Files\PostgreSQL\*\bin\.'
}

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$migrationsDir = Join-Path $scriptDir 'sql\migrations'
if (-not (Test-Path $migrationsDir)) {
    throw "Migrations directory not found: $migrationsDir"
}

$bootstrapLedgerSql = @"
CREATE TABLE IF NOT EXISTS public.hamoola_sql_migrations (
    filename text PRIMARY KEY,
    checksum_sha256 text NOT NULL,
    applied_at timestamp with time zone NOT NULL DEFAULT now(),
    applied_by text
);
"@

& $psqlPath $ConnectionString -v ON_ERROR_STOP=1 -q -c $bootstrapLedgerSql
if ($LASTEXITCODE -ne 0) {
    throw "Failed to initialize public.hamoola_sql_migrations ledger."
}

$existingRows = & $psqlPath $ConnectionString -v ON_ERROR_STOP=1 -t -A -F "|" -c "SELECT filename, checksum_sha256 FROM public.hamoola_sql_migrations ORDER BY filename;"
if ($LASTEXITCODE -ne 0) {
    throw "Failed to query public.hamoola_sql_migrations."
}

$appliedMap = @{}
foreach ($row in $existingRows) {
    if ([string]::IsNullOrWhiteSpace($row)) { continue }
    $parts = $row.Split('|', 2)
    if ($parts.Count -eq 2) {
        $appliedMap[$parts[0].Trim()] = $parts[1].Trim()
    }
}

$files = Get-ChildItem -Path $migrationsDir -Filter '*.sql' | Sort-Object Name
if ($files.Count -eq 0) {
    Write-Host 'No migration files found in sql/migrations/.' -ForegroundColor Yellow
    exit 0
}

$pending = @()
$mismatched = @()

foreach ($file in $files) {
    $hash = (Get-FileHash -Path $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($appliedMap.ContainsKey($file.Name)) {
        if ($appliedMap[$file.Name] -ne $hash) {
            $mismatched += $file.Name
            Write-Warning "CHECKSUM MISMATCH: $($file.Name) was modified after being applied!"
        } else {
            Write-Host "  [APPLIED] $($file.Name)" -ForegroundColor DarkGray
        }
    } else {
        $pending += [PSCustomObject]@{ File = $file; Hash = $hash }
        Write-Host "  [PENDING] $($file.Name)" -ForegroundColor Yellow
    }
}

if ($CheckOnly) {
    Write-Host "`nSummary: $($appliedMap.Count) applied, $($pending.Count) pending, $($mismatched.Count) checksum mismatches." -ForegroundColor Cyan
    if ($mismatched.Count -gt 0) { exit 2 }
    exit 0
}

if ($MarkApplied -and $MarkApplied.Count -gt 0) {
    foreach ($targetName in $MarkApplied) {
        $match = $files | Where-Object { $_.Name -eq $targetName } | Select-Object -First 1
        if (-not $match) {
            throw "File specified in -MarkApplied not found: $targetName"
        }
        $hash = (Get-FileHash -Path $match.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
        $safeUser = ($AppliedBy -replace "'", "''")
        $safeName = ($match.Name -replace "'", "''")
        $sql = "INSERT INTO public.hamoola_sql_migrations (filename, checksum_sha256, applied_by) VALUES ('$safeName', '$hash', '$safeUser') ON CONFLICT (filename) DO UPDATE SET checksum_sha256 = EXCLUDED.checksum_sha256, applied_by = EXCLUDED.applied_by;"
        & $psqlPath $ConnectionString -v ON_ERROR_STOP=1 -q -c $sql
        if ($LASTEXITCODE -ne 0) { throw "Failed to mark $targetName as applied." }
        Write-Host "  [MARKED APPLIED] $($match.Name)" -ForegroundColor Green
    }
    exit 0
}

if ($pending.Count -eq 0) {
    Write-Host 'Database is up-to-date. Zero pending migrations.' -ForegroundColor Green
    exit 0
}

foreach ($item in $pending) {
    $file = $item.File
    $hash = $item.Hash
    Write-Host "Applying $($file.Name) ..." -ForegroundColor Cyan
    & $psqlPath $ConnectionString -v ON_ERROR_STOP=1 -f $file.FullName
    if ($LASTEXITCODE -ne 0) {
        throw "Migration failed on $($file.Name) with exit code $LASTEXITCODE."
    }
    $safeUser = ($AppliedBy -replace "'", "''")
    $safeName = ($file.Name -replace "'", "''")
    $recordSql = "INSERT INTO public.hamoola_sql_migrations (filename, checksum_sha256, applied_by) VALUES ('$safeName', '$hash', '$safeUser');"
    & $psqlPath $ConnectionString -v ON_ERROR_STOP=1 -q -c $recordSql
    if ($LASTEXITCODE -ne 0) {
        throw "Applied $($file.Name) but failed to record it in public.hamoola_sql_migrations."
    }
    Write-Host "  [OK] $($file.Name)" -ForegroundColor Green
}

Write-Host "All $($pending.Count) pending migration(s) applied and recorded." -ForegroundColor Green
