[CmdletBinding()]
param(
    [switch]$ForceRegenerateKeys,
    [switch]$SkipUserSecrets
)

$ErrorActionPreference = 'Stop'
$backendRoot = Split-Path -Parent $PSScriptRoot
$envExample = Join-Path $backendRoot '.env.example'
$envFile = Join-Path $backendRoot '.env'
$apiProj = Join-Path $backendRoot 'Backend/Hamoola.API/Hamoola.API.csproj'

if (-not (Test-Path $envExample)) {
    throw "Missing template file: $envExample"
}

if (-not (Test-Path $envFile)) {
    Copy-Item -LiteralPath $envExample -Destination $envFile -Force
    Write-Host "Created local .env from .env.example."
}

function New-Base64Key256 {
    $bytes = New-Object byte[] 32
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $rng.GetBytes($bytes)
    }
    finally {
        $rng.Dispose()
    }
    return [Convert]::ToBase64String($bytes)
}

function Get-Or-SetEnvKey([string[]]$lines, [string]$key, [string]$generatedValue, [bool]$force) {
    $pattern = "^$([regex]::Escape($key))=(.*)$"
    $updated = $false
    $finalValue = $null

    $newLines = foreach ($line in $lines) {
        if ($line -match $pattern) {
            $existing = $matches[1].Trim()
            if (-not $force -and -not [string]::IsNullOrWhiteSpace($existing)) {
                $finalValue = $existing
                $line
            }
            else {
                $finalValue = $generatedValue
                $updated = $true
                "$key=$finalValue"
            }
        }
        else {
            $line
        }
    }

    if ($null -eq $finalValue) {
        $finalValue = $generatedValue
        $updated = $true
        $newLines = @($newLines) + "$key=$finalValue"
    }

    return @{
        Lines = $newLines
        Value = $finalValue
        Updated = $updated
    }
}

$cryptoKeys = @(
    'IdentitySecurity__OtpHmacKey',
    'IdentitySecurity__OtpEncryptionKey',
    'IdentitySecurity__ProvisioningHmacKey',
    'RegistrationSecurity__HmacKey',
    'RegistrationSecurity__EncryptionKey',
    'IdentityTokens__SigningKey',
    'DocumentSecurity__PresignedUrlHmacKey'
)

$envLines = Get-Content -LiteralPath $envFile
$resolvedKeys = @{}
$generatedCount = 0

foreach ($key in $cryptoKeys) {
    $res = Get-Or-SetEnvKey -lines $envLines -key $key -generatedValue (New-Base64Key256) -force:$ForceRegenerateKeys
    $envLines = $res.Lines
    $resolvedKeys[$key] = $res.Value
    if ($res.Updated) { $generatedCount++ }
}

Set-Content -LiteralPath $envFile -Value $envLines -Encoding UTF8
Write-Host "Local .env verified ($generatedCount cryptographic key(s) generated; secret values suppressed)."

if (-not $SkipUserSecrets) {
    # Read PG settings from .env if present
    $pgUser = 'postgres'
    $pgPass = 'postgres_dev_password'
    $pgDb = 'hamoola_dev'
    $pgPort = '5434'
    foreach ($line in $envLines) {
        if ($line -match '^POSTGRES_USER=(.+)$') { $pgUser = $matches[1].Trim() }
        elseif ($line -match '^POSTGRES_PASSWORD=(.+)$') { $pgPass = $matches[1].Trim() }
        elseif ($line -match '^POSTGRES_DB=(.+)$') { $pgDb = $matches[1].Trim() }
        elseif ($line -match '^POSTGRES_HOST_PORT=(.+)$') { $pgPort = $matches[1].Trim() }
    }

    $hostConn = "Host=localhost;Port=$pgPort;Database=$pgDb;Username=$pgUser;Password=$pgPass;"
    $localAppData = [Environment]::GetFolderPath('LocalApplicationData')
    if ([string]::IsNullOrWhiteSpace($localAppData)) { $localAppData = $backendRoot }
    $localStorage = Join-Path $localAppData 'Hamoola\storage\identity-documents'
    New-Item -ItemType Directory -Path $localStorage -Force | Out-Null

    dotnet user-secrets set "ConnectionStrings:DefaultConnection" $hostConn --project $apiProj | Out-Null
    dotnet user-secrets set "Storage:RootPath" $localStorage --project $apiProj | Out-Null
    dotnet user-secrets set "IdentitySecurity:OtpKeyVersion" "v1" --project $apiProj | Out-Null
    dotnet user-secrets set "RegistrationSecurity:KeyVersion" "v1" --project $apiProj | Out-Null

    foreach ($entry in $resolvedKeys.GetEnumerator()) {
        $configKey = $entry.Key -replace '__', ':'
        dotnet user-secrets set $configKey $entry.Value --project $apiProj | Out-Null
    }

    Write-Host "Synchronized dotnet user-secrets for Visual Studio F5 (Host Postgres port $pgPort, local storage ready)."
}
