[CmdletBinding()]
param(
    [ValidateSet('hamoola_dev', 'hamoola_test', 'hamoola_unit_tests')]
    [string]$Database = 'hamoola_dev',
    [string]$HostName = 'localhost',
    [int]$Port = 5434,
    [string]$Username = 'postgres',
    [string]$Password = 'postgres_dev_password',
    [string]$ConnectionString,
    [switch]$NoBuild
)

$ErrorActionPreference = 'Stop'
$backendRoot = Split-Path -Parent $PSScriptRoot

if ([string]::IsNullOrWhiteSpace($ConnectionString)) {
    $ConnectionString = "Host=$HostName;Port=$Port;Database=$Database;Username=$Username;Password=$Password;"
}

$modules = @(
    @{ Name = 'Identity';           Proj = (Join-Path $backendRoot 'Backend/Modules/Identity/Hamoola.Identity.csproj');                     Ctx = 'ApplicationIdentityDbContext' },
    @{ Name = 'UserManagement';     Proj = (Join-Path $backendRoot 'Backend/Modules/UserManagement/Hamoola.UserManagement.csproj');         Ctx = 'UserManagementDbContext' },
    @{ Name = 'Administration';     Proj = (Join-Path $backendRoot 'Backend/Modules/Administration/Hamoola.Administration.csproj');         Ctx = 'AdministrationDbContext' },
    @{ Name = 'TransportResources'; Proj = (Join-Path $backendRoot 'Backend/Modules/TransportResources/Hamoola.TransportResources.csproj'); Ctx = 'TransportResourcesDbContext' }
)

if (-not $NoBuild) {
    Write-Host "Building solution Hamoola.slnx before applying migrations..."
    dotnet build (Join-Path $backendRoot 'Hamoola.slnx')
    if ($LASTEXITCODE -ne 0) { throw "Build failed." }
}

foreach ($m in $modules) {
    Write-Host "Applying EF Core migrations for $($m.Name) ($($m.Ctx)) -> Database '$Database'..."
    dotnet ef database update `
        --project $m.Proj `
        --startup-project $m.Proj `
        --context $m.Ctx `
        --connection $ConnectionString `
        --no-build
    if ($LASTEXITCODE -ne 0) {
        throw "Failed applying migrations for module $($m.Name)."
    }
}

Write-Host "All 4 module migrations applied cleanly to '$Database'."
