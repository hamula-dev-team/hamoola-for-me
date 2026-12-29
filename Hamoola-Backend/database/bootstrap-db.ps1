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
    [switch]$SeedDevAccounts,

    [Parameter(Mandatory = $false)]
    [switch]$SeedDemoMarketplace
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

function Resolve-HamoolaPostgresTarget {
    param([Parameter(Mandatory = $true)][string]$RawConnectionString)

    $trimmed = $RawConnectionString.Trim()
    if ([string]::IsNullOrWhiteSpace($trimmed)) {
        throw 'Empty PostgreSQL connection string.'
    }

    $targetHost = $null
    $targetPort = 5432
    $targetDb = $null
    $targetUser = $null
    $targetPass = ''
    $extraParams = [ordered]@{}

    if ($trimmed -match '^(postgres|postgresql)://') {
        try {
            $uri = [System.Uri]::new($trimmed)
        } catch {
            throw 'Invalid PostgreSQL URI format (connection details redacted).'
        }

        $targetHost = $uri.Host
        if ($uri.Port -gt 0) { $targetPort = $uri.Port }
        $targetDb = [System.Uri]::UnescapeDataString($uri.AbsolutePath.TrimStart('/'))

        if (-not [string]::IsNullOrEmpty($uri.UserInfo)) {
            $sep = $uri.UserInfo.IndexOf(':')
            if ($sep -ge 0) {
                $targetUser = [System.Uri]::UnescapeDataString($uri.UserInfo.Substring(0, $sep))
                $targetPass = [System.Uri]::UnescapeDataString($uri.UserInfo.Substring($sep + 1))
            } else {
                $targetUser = [System.Uri]::UnescapeDataString($uri.UserInfo)
            }
        }

        $rawQuery = $uri.Query.TrimStart('?')
        if (-not [string]::IsNullOrWhiteSpace($rawQuery)) {
            foreach ($pair in ($rawQuery -split '&')) {
                if ([string]::IsNullOrWhiteSpace($pair)) { continue }
                $kvSep = $pair.IndexOf('=')
                if ($kvSep -gt 0) {
                    $k = [System.Uri]::UnescapeDataString($pair.Substring(0, $kvSep))
                    $v = [System.Uri]::UnescapeDataString($pair.Substring($kvSep + 1))
                    $extraParams[$k] = $v
                }
            }
        }
    } else {
        $builder = New-Object System.Data.Common.DbConnectionStringBuilder
        try {
            $builder.set_ConnectionString($trimmed)
        } catch {
            throw 'Invalid PostgreSQL key=value connection string format (connection details redacted).'
        }

        $map = @{}
        foreach ($key in $builder.Keys) {
            $map[$key.ToString().Trim().ToLowerInvariant()] = $builder[$key].ToString()
        }

        $targetHost = if ($map.ContainsKey('host')) { $map['host'] } elseif ($map.ContainsKey('server')) { $map['server'] } else { $null }
        if ($map.ContainsKey('port') -and -not [string]::IsNullOrWhiteSpace($map['port'])) {
            $parsedPort = 0
            if (-not [int]::TryParse($map['port'], [ref]$parsedPort) -or $parsedPort -le 0 -or $parsedPort -gt 65535) {
                throw 'Invalid PostgreSQL port in connection string (connection details redacted).'
            }
            $targetPort = $parsedPort
        }
        $targetDb = if ($map.ContainsKey('database')) { $map['database'] } elseif ($map.ContainsKey('initial catalog')) { $map['initial catalog'] } else { $null }
        $targetUser = if ($map.ContainsKey('username')) { $map['username'] } elseif ($map.ContainsKey('user id')) { $map['user id'] } elseif ($map.ContainsKey('uid')) { $map['uid'] } else { $null }
        if ($map.ContainsKey('password')) { $targetPass = $map['password'] }
        elseif ($map.ContainsKey('pwd')) { $targetPass = $map['pwd'] }

        foreach ($entry in $map.GetEnumerator()) {
            if ($entry.Key -notin @('host', 'server', 'port', 'database', 'initial catalog', 'username', 'user id', 'uid', 'password', 'pwd')) {
                $extraParams[$entry.Key] = $entry.Value
            }
        }
    }

    if ([string]::IsNullOrWhiteSpace($targetHost) -or [string]::IsNullOrWhiteSpace($targetDb) -or [string]::IsNullOrWhiteSpace($targetUser)) {
        throw 'PostgreSQL connection string must explicitly specify Host, Database, and Username (connection details redacted).'
    }

    $npgsqlBuilder = New-Object System.Data.Common.DbConnectionStringBuilder
    $npgsqlBuilder['Host'] = $targetHost.Trim()
    $npgsqlBuilder['Port'] = $targetPort
    $npgsqlBuilder['Database'] = $targetDb.Trim()
    $npgsqlBuilder['Username'] = $targetUser
    $npgsqlBuilder['Password'] = $targetPass
    foreach ($kv in $extraParams.GetEnumerator()) {
        $npgsqlBuilder[$kv.Key] = $kv.Value
    }
    $npgsqlConn = $npgsqlBuilder.get_ConnectionString()

    # Re-parse the generated Npgsql string to guarantee psql and dotnet ef resolve the exact same target.
    $verifyBuilder = New-Object System.Data.Common.DbConnectionStringBuilder
    $verifyBuilder.set_ConnectionString($npgsqlConn)
    $efHost = $verifyBuilder['Host'].ToString().Trim()
    $efPort = [int]$verifyBuilder['Port']
    $efDb = $verifyBuilder['Database'].ToString().Trim()

    if ($efHost.ToLowerInvariant() -ne $targetHost.Trim().ToLowerInvariant() -or $efPort -ne $targetPort -or $efDb -ne $targetDb.Trim()) {
        throw "Resolved target mismatch between SQL and EF connection configs (expected $($targetHost):$($targetPort)/$($targetDb), got $($efHost):$($efPort)/$($efDb))."
    }

    return [PSCustomObject]@{
        Host       = $targetHost.Trim()
        Port       = $targetPort
        Database   = $targetDb.Trim()
        Username   = $targetUser
        Password   = $targetPass
        SslMode    = if ($extraParams.Contains('sslmode')) { $extraParams['sslmode'] } else { $null }
        NpgsqlConn = $npgsqlConn
    }
}

$target = Resolve-HamoolaPostgresTarget -RawConnectionString $ConnectionString
Write-Host "Target PostgreSQL database (credentials redacted): $($target.Host):$($target.Port)/$($target.Database)" -ForegroundColor Cyan

$envKeysToManage = @(
    'PGHOST', 'PGPORT', 'PGDATABASE', 'PGUSER', 'PGPASSWORD', 'PGSSLMODE',
    'Database__ConnectionString', 'ConnectionStrings__DefaultConnection'
)
$savedEnv = @{}
foreach ($k in $envKeysToManage) {
    $savedEnv[$k] = [System.Environment]::GetEnvironmentVariable($k, 'Process')
}

try {
    [System.Environment]::SetEnvironmentVariable('PGHOST', $target.Host, 'Process')
    [System.Environment]::SetEnvironmentVariable('PGPORT', $target.Port.ToString(), 'Process')
    [System.Environment]::SetEnvironmentVariable('PGDATABASE', $target.Database, 'Process')
    [System.Environment]::SetEnvironmentVariable('PGUSER', $target.Username, 'Process')
    [System.Environment]::SetEnvironmentVariable('PGPASSWORD', $target.Password, 'Process')
    if (-not [string]::IsNullOrWhiteSpace($target.SslMode)) {
        [System.Environment]::SetEnvironmentVariable('PGSSLMODE', $target.SslMode, 'Process')
    } else {
        [System.Environment]::SetEnvironmentVariable('PGSSLMODE', $null, 'Process')
    }

    # Override user-secrets and any pre-existing process env vars so dotnet ef always targets the exact same DB.
    [System.Environment]::SetEnvironmentVariable('Database__ConnectionString', $target.NpgsqlConn, 'Process')
    [System.Environment]::SetEnvironmentVariable('ConnectionStrings__DefaultConnection', $target.NpgsqlConn, 'Process')

    $actualMeta = (& $psqlPath -t -A -v ON_ERROR_STOP=1 -c "SELECT current_database() || '|' || coalesce(inet_server_port()::text, '');")
    if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($actualMeta)) {
        throw "Failed to verify connectivity to target database $($target.Host):$($target.Port)/$($target.Database)."
    }
    $metaParts = ($actualMeta.Trim() -split '\|')
    $actualDb = $metaParts[0]
    $actualPort = if ($metaParts.Length -gt 1) { $metaParts[1] } else { '' }
    if ($actualDb -ne $target.Database -or ($actualPort -and $actualPort -ne $target.Port.ToString())) {
        throw "Connected PostgreSQL destination mismatch (expected $($target.Host):$($target.Port)/$($target.Database), got port=$($actualPort)/db=$($actualDb)). Aborting before any write."
    }

    Write-Host "Applying $($sqlFiles.Count) SQL-First scripts from $sqlDir ..." -ForegroundColor Cyan

    foreach ($file in $sqlFiles) {
        Write-Host "  -> $($file.Name)" -ForegroundColor Gray
        & $psqlPath -v ON_ERROR_STOP=1 -f $file.FullName
        if ($LASTEXITCODE -ne 0) {
            throw "SQL migration failed with exit code $LASTEXITCODE on file: $($file.Name)"
        }
    }

    Write-Host 'All SQL-First scripts applied successfully.' -ForegroundColor Green

    if ($SeedDevAccounts) {
        $devSeedPath = Join-Path $scriptDir 'dev-seed-accounts.sql'
        if (Test-Path $devSeedPath) {
            Write-Host 'Applying local development login accounts (dev-seed-accounts.sql) ...' -ForegroundColor Yellow
            & $psqlPath -v ON_ERROR_STOP=1 -f $devSeedPath
            if ($LASTEXITCODE -ne 0) {
                throw "Dev account seeder failed with exit code $LASTEXITCODE."
            }
            Write-Host 'Development login accounts seeded successfully.' -ForegroundColor Green
        }
        $devFinanceSeedPath = Join-Path $scriptDir 'dev-seed-finance-accounts.sql'
        if (Test-Path $devFinanceSeedPath) {
            Write-Host 'Applying local development finance accounts (dev-seed-finance-accounts.sql) ...' -ForegroundColor Yellow
            & $psqlPath -v ON_ERROR_STOP=1 -f $devFinanceSeedPath
            if ($LASTEXITCODE -ne 0) {
                throw "Dev finance account seeder failed with exit code $LASTEXITCODE."
            }
            Write-Host 'Development finance accounts seeded successfully.' -ForegroundColor Green
        }
    }

    if ($SeedDemoMarketplace) {
        $demoSeedPath = Join-Path $scriptDir 'dev-seed-marketplace-demo.sql'
        if (Test-Path $demoSeedPath) {
            Write-Host 'Applying local development marketplace demo data (dev-seed-marketplace-demo.sql) ...' -ForegroundColor Yellow
            & $psqlPath -v ON_ERROR_STOP=1 -f $demoSeedPath
            if ($LASTEXITCODE -ne 0) {
                throw "Dev marketplace demo seeder failed with exit code $LASTEXITCODE."
            }
            Write-Host 'Development marketplace demo data seeded successfully.' -ForegroundColor Green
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
            Write-Host "Applying EF Core migrations for $($mod.Module) ($($mod.Context)) -> $($target.Host):$($target.Port)/$($target.Database) ..." -ForegroundColor Cyan
            dotnet ef database update --project $mod.Project --startup-project $apiProject --context $mod.Context
            if ($LASTEXITCODE -ne 0) {
                throw "EF Core migration failed for module $($mod.Module) ($($mod.Context))."
            }
        }

        Write-Host 'All discovered EF Core migrations applied successfully.' -ForegroundColor Green
    }
} finally {
    foreach ($k in $envKeysToManage) {
        [System.Environment]::SetEnvironmentVariable($k, $savedEnv[$k], 'Process')
    }
}
