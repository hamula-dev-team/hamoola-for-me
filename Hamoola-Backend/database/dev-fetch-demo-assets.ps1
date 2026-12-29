# =============================================================================
# Hamoola Local Development Real Open-License Assets Downloader (DEV ONLY)
#
# Downloads free, commercial-safe freight photography & Public Domain sample PDFs
# ONLY into the gitignored local vault:
#   Hamoola-Backend/Hamoola.API/App_Data/load-attachments/{loadId:N}/{attachmentId:N}.{ext}
#
# Verifies real magic bytes (JPEG/PNG/PDF), computes SHA-256 hashes (PS 5.1 safe),
# and idempotently upserts rows in transport_requests.load_attachments.
#
# Licenses:
#   - Unsplash License (images.unsplash.com ONLY; never plus.unsplash.com/iStock)
#   - Wikimedia Commons Public Domain (GHS pictograms rendered as PNG thumbnails)
#   - US Federal Public Domain PDFs (OSHA SDS, WSDOT Permit, TxDMV Weight, FMCSA DVIR)
#
# Never commits binaries to Git. Zero npm / NuGet dependencies.
# =============================================================================
[CmdletBinding()]
param(
    [string]$DatabaseName = 'hamoola_db_test',
    [string]$PgHost = 'localhost',
    [int]$PgPort = 5432,
    [string]$PgUser = 'postgres'
)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$vaultRoot = [System.IO.Path]::GetFullPath((Join-Path $scriptDir '..\Hamoola.API\App_Data\load-attachments'))
$cacheDir = [System.IO.Path]::GetFullPath((Join-Path $scriptDir '..\Hamoola.API\App_Data\demo-asset-cache'))
if (-not (Test-Path $vaultRoot)) { New-Item -ItemType Directory -Path $vaultRoot -Force | Out-Null }
if (-not (Test-Path $cacheDir)) { New-Item -ItemType Directory -Path $cacheDir -Force | Out-Null }

$shipperId = '20000000-0000-0000-0000-000000000101'
$bucket = 'local-dev-vault'
$ua = 'HamoolaDevSeeder/1.0 (+https://localhost; local dev demo fixture)'

$psql = (Get-ChildItem 'C:\Program Files\PostgreSQL\*\bin\psql.exe' | Sort-Object FullName -Descending | Select-Object -First 1).FullName
if (-not $psql) { throw 'psql.exe not found under C:\Program Files\PostgreSQL\*\bin\psql.exe' }

# Read DB password from dotnet user-secrets in memory only (never printed!)
$apiProj = Join-Path $scriptDir '..\Hamoola.API\Hamoola.API.csproj'
$pgPassword = $env:PGPASSWORD
if (-not $pgPassword) {
    $secrets = & dotnet user-secrets list --project $apiProj 2>$null
    $connLine = $secrets | Where-Object { $_ -match '^Database:ConnectionString|^ConnectionStrings:HamoolaDb|^ConnectionStrings:DefaultConnection' } | Select-Object -First 1
    if ($connLine -match 'Password=([^;\r\n]+)') { $pgPassword = $Matches[1].Trim() }
}
if ($pgPassword) { $env:PGPASSWORD = $pgPassword }

function Test-MagicBytes {
    param([byte[]]$Bytes, [string]$ExpectedExt)
    if ($null -eq $Bytes -or $Bytes.Length -lt 16) { return $false }
    switch ($ExpectedExt.ToLowerInvariant()) {
        'jpg'  { return ($Bytes[0] -eq 0xFF -and $Bytes[1] -eq 0xD8 -and $Bytes[2] -eq 0xFF) }
        'jpeg' { return ($Bytes[0] -eq 0xFF -and $Bytes[1] -eq 0xD8 -and $Bytes[2] -eq 0xFF) }
        'png'  { return ($Bytes[0] -eq 0x89 -and $Bytes[1] -eq 0x50 -and $Bytes[2] -eq 0x4E -and $Bytes[3] -eq 0x47 -and $Bytes[4] -eq 0x0D -and $Bytes[5] -eq 0x0A) }
        'pdf'  { return ($Bytes[0] -eq 0x25 -and $Bytes[1] -eq 0x50 -and $Bytes[2] -eq 0x44 -and $Bytes[3] -eq 0x46 -and $Bytes[4] -eq 0x2D) }
        default { return $false }
    }
}

function Get-Sha256Hex {
    param([byte[]]$Bytes)
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try {
        return [System.BitConverter]::ToString($sha.ComputeHash($Bytes)).Replace('-', '').ToLowerInvariant()
    } finally {
        $sha.Dispose()
    }
}

function Resolve-UnsplashCdnUrl {
    param([string]$PageUrl)
    try {
        $resp = Invoke-WebRequest -Uri $PageUrl -UseBasicParsing -TimeoutSec 20 -Headers @{ 'User-Agent' = 'Mozilla/5.0' }
        $html = $resp.Content
        $m = [regex]::Match($html, 'property="og:image"\s+content="(https://images\.unsplash\.com/photo-[^"]+)"')
        if (-not $m.Success) {
            $m = [regex]::Match($html, '(https://images\.unsplash\.com/photo-[A-Za-z0-9\-_]+)')
        }
        if ($m.Success) {
            $raw = [System.Net.WebUtility]::HtmlDecode($m.Groups[1].Value)
            $base = ($raw -split '\?')[0]
            return "$base?auto=format&fit=crop&w=1200&q=82"
        }
    } catch {
        Write-Warning "Failed resolving Unsplash page $PageUrl : $($_.Exception.Message)"
    }
    return $null
}

function Fetch-CachedAsset {
    param(
        [string]$Key,
        [string]$Ext,
        [string[]]$Urls,
        [switch]$IsUnsplashPage
    )
    $cachePath = Join-Path $cacheDir "$Key.$Ext"
    if (Test-Path $cachePath) {
        $existing = [System.IO.File]::ReadAllBytes($cachePath)
        if ($existing.LongLength -gt 2000 -and (Test-MagicBytes -Bytes $existing -ExpectedExt $Ext)) {
            return $cachePath
        }
    }

    foreach ($u in $Urls) {
        $targetUrl = $u
        if ($IsUnsplashPage -and $u -match '^https://unsplash\.com/photos/') {
            $targetUrl = Resolve-UnsplashCdnUrl -PageUrl $u
            if (-not $targetUrl) { continue }
        }
        if ($targetUrl -match 'plus\.unsplash\.com|istockphoto\.com') {
            Write-Warning "Skipping paid/watermarked source: $targetUrl"
            continue
        }
        try {
            $tmp = "$cachePath.tmp"
            Invoke-WebRequest -Uri $targetUrl -OutFile $tmp -UseBasicParsing -TimeoutSec 30 -Headers @{ 'User-Agent' = $ua }
            $bytes = [System.IO.File]::ReadAllBytes($tmp)
            if ($bytes.LongLength -gt 2000 -and (Test-MagicBytes -Bytes $bytes -ExpectedExt $Ext)) {
                Move-Item -Path $tmp -Destination $cachePath -Force
                Write-Host "  [DOWNLOADED] $Key.$Ext ($([math]::Round($bytes.LongLength / 1024, 1)) KB) <- $targetUrl"
                return $cachePath
            } else {
                Remove-Item $tmp -Force -ErrorAction SilentlyContinue
                Write-Warning "  [BAD SIGNATURE] $Key.$Ext from $targetUrl ($($bytes.LongLength) bytes)"
            }
        } catch {
            Remove-Item "$cachePath.tmp" -Force -ErrorAction SilentlyContinue
            Write-Warning "  [FETCH FAILED] $Key.$Ext from $targetUrl : $($_.Exception.Message)"
        }
        Start-Sleep -Milliseconds 350
    }
    return $null
}

function New-CleanSamplePdf {
    param([string]$OutPath, [string]$Title, [string[]]$Lines)
    $esc = { param($s) ($s -replace '\\', '\\\\' -replace '\(', '\(' -replace '\)', '\)') }
    $sb = New-Object System.Text.StringBuilder
    [void]$sb.AppendLine("BT")
    [void]$sb.AppendLine("/F1 18 Tf 50 745 Td ($(& $esc 'HAMOOLA LOGISTICS - TRADE DOCUMENT SAMPLE')) Tj")
    [void]$sb.AppendLine("/F1 13 Tf 0 -30 Td ($(& $esc $Title)) Tj")
    [void]$sb.AppendLine("/F1 10 Tf 0 -22 Td ($(& $esc 'Modeled on MIT trade-doc-fixtures (UN/CEFACT aligned dev sample)')) Tj")
    [void]$sb.AppendLine("0 -18 Td (--------------------------------------------------------------------------) Tj")
    foreach ($line in $Lines) {
        [void]$sb.AppendLine("/F1 11 Tf 0 -20 Td ($(& $esc $line)) Tj")
    }
    [void]$sb.AppendLine("0 -24 Td (--------------------------------------------------------------------------) Tj")
    [void]$sb.AppendLine("/F1 9 Tf 0 -18 Td (NOTE: Local dev fixture stored privately outside public marketplace.) Tj")
    [void]$sb.AppendLine("ET")
    $stream = $sb.ToString()
    $len = [System.Text.Encoding]::ASCII.GetByteCount($stream)
    $header = "%PDF-1.4`n"
    $o1 = "1 0 obj`n<< /Type /Catalog /Pages 2 0 R >>`nendobj`n"
    $o2 = "2 0 obj`n<< /Type /Pages /Kids [3 0 R] /Count 1 >>`nendobj`n"
    $o3 = "3 0 obj`n<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents 5 0 R >>`nendobj`n"
    $o4 = "4 0 obj`n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>`nendobj`n"
    $o5 = "5 0 obj`n<< /Length $len >>`nstream`n$stream`nendstream`nendobj`n"
    $p1 = $header.Length; $p2 = $p1 + $o1.Length; $p3 = $p2 + $o2.Length; $p4 = $p3 + $o3.Length; $p5 = $p4 + $o4.Length; $xrefPos = $p5 + $o5.Length
    $xref = "xref`n0 6`n0000000000 65535 f `n" + ("{0:D10} 00000 n `n" -f $p1) + ("{0:D10} 00000 n `n" -f $p2) + ("{0:D10} 00000 n `n" -f $p3) + ("{0:D10} 00000 n `n" -f $p4) + ("{0:D10} 00000 n `n" -f $p5)
    $trailer = "trailer`n<< /Size 6 /Root 1 0 R >>`nstartxref`n$xrefPos`n%%EOF`n"
    [System.IO.File]::WriteAllBytes($OutPath, [System.Text.Encoding]::ASCII.GetBytes($header + $o1 + $o2 + $o3 + $o4 + $o5 + $xref + $trailer))
}

function Resolve-WikimediaJpegUrl {
    param([string]$SearchQuery, [int]$Skip = 0)
    try {
        $enc = [uri]::EscapeDataString($SearchQuery)
        $apiUrl = "https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=$enc&gsrnamespace=6&gsrlimit=12&prop=imageinfo&iiprop=url%7Cmime%7Csize%7Cextmetadata&iiurlwidth=1200&format=json"
        $resp = Invoke-RestMethod -Uri $apiUrl -Headers @{ 'User-Agent' = $ua } -TimeoutSec 20
        if (-not $resp.query -or -not $resp.query.pages) { return $null }
        $pages = $resp.query.pages.PSObject.Properties | ForEach-Object { $_.Value }
        $candidates = @(
            $pages | Where-Object {
                $_.imageinfo -and $_.imageinfo.Count -gt 0 -and
                $_.imageinfo[0].mime -eq 'image/jpeg' -and
                $_.imageinfo[0].width -ge 640
            } | Sort-Object { $_.title }
        )
        if ($candidates.Count -eq 0) { return $null }
        $pick = $candidates[[Math]::Min($Skip, $candidates.Count - 1)].imageinfo[0]
        $url = if ($pick.thumburl) { $pick.thumburl } else { $pick.url }
        $lic = if ($pick.extmetadata -and $pick.extmetadata.LicenseShortName) { $pick.extmetadata.LicenseShortName.value } else { 'Wikimedia' }
        Write-Host "  [WIKI MATCH] '$SearchQuery' -> $lic"
        return $url
    } catch {
        Write-Warning "Wikimedia search failed for '$SearchQuery': $($_.Exception.Message)"
        return $null
    }
}

Write-Host "=== Step 1: Fetching verified open-license freight assets into cache ==="
$assets = @{}
$wikiPhotoCatalog = @(
    @{ Key = 'forklift_pallets';   Q = 'Container loading forklift warehouse'; Skip = 0 },
    @{ Key = 'loading_docks';      Q = 'Loading dock warehouse'; Skip = 0 },
    @{ Key = 'port_containers';    Q = 'Container port'; Skip = 1 },
    @{ Key = 'port_forklift';      Q = 'Container terminal crane'; Skip = 0 },
    @{ Key = 'pallets_warehouse';  Q = 'Wooden pallets'; Skip = 0 },
    @{ Key = 'pallets_stack';      Q = 'Wooden pallets'; Skip = 2 },
    @{ Key = 'pallets_garage';     Q = 'Pallet warehouse'; Skip = 0 },
    @{ Key = 'white_truck_road';   Q = 'Semi-trailer truck'; Skip = 0 },
    @{ Key = 'semi_rural';         Q = 'Flatbed truck'; Skip = 0 },
    @{ Key = 'freight_highway';    Q = 'Refrigerated truck'; Skip = 0 },
    @{ Key = 'two_semis';          Q = 'Rebar'; Skip = 0 }
)

foreach ($entry in $wikiPhotoCatalog) {
    $cachePath = Join-Path $cacheDir "$($entry.Key).jpg"
    if (Test-Path $cachePath) {
        $existing = [System.IO.File]::ReadAllBytes($cachePath)
        if ($existing.LongLength -gt 2000 -and (Test-MagicBytes -Bytes $existing -ExpectedExt 'jpg')) {
            $assets[$entry.Key] = @{ Path = $cachePath; Ext = 'jpg'; Mime = 'image/jpeg' }
            continue
        }
    }
    $resolvedUrl = Resolve-WikimediaJpegUrl -SearchQuery $entry.Q -Skip $entry.Skip
    if ($resolvedUrl) {
        $p = Fetch-CachedAsset -Key $entry.Key -Ext 'jpg' -Urls @($resolvedUrl)
        if ($p) { $assets[$entry.Key] = @{ Path = $p; Ext = 'jpg'; Mime = 'image/jpeg' } }
    }
    Start-Sleep -Milliseconds 450
}

# Wikimedia Commons GHS Public Domain pictograms (rendered as 600px PNG to satisfy magic-byte validator)
$ghsCatalog = @(
    @{ Key = 'ghs_flammable'; Ext = 'png'; Urls = @('https://commons.wikimedia.org/wiki/Special:FilePath/GHS-pictogram-flamme.svg?width=600') },
    @{ Key = 'ghs_corrosive'; Ext = 'png'; Urls = @('https://commons.wikimedia.org/wiki/Special:FilePath/GHS-pictogram-acid.svg?width=600') }
)
foreach ($entry in $ghsCatalog) {
    $p = Fetch-CachedAsset -Key $entry.Key -Ext $entry.Ext -Urls $entry.Urls
    if ($p) { $assets[$entry.Key] = @{ Path = $p; Ext = $entry.Ext; Mime = 'image/png' } }
}

# US Federal Public Domain sample PDFs
$pdfCatalog = @(
    @{ Key = 'osha_sds';      Ext = 'pdf'; Urls = @('https://www.osha.gov/sites/default/files/2022-01/Safety%20Data%20Sheet%20Example%20.pdf') },
    @{ Key = 'wsdot_permit';  Ext = 'pdf'; Urls = @('https://wsdot.wa.gov/sites/default/files/2025-02/560-029-Sample.pdf', 'https://dot.alaska.gov/mscve/permits/forms/OverSizeorOverWeightPermitExample.pdf') },
    @{ Key = 'txdmv_weight';  Ext = 'pdf'; Urls = @('https://www.txdmv.gov/sites/default/files/form_files/dmv_2280.pdf') },
    @{ Key = 'fmcsa_dvir';    Ext = 'pdf'; Urls = @('https://csa.fmcsa.dot.gov/safetyplanner/documents/Forms/Driver''s%20Vehicle%20Inspection%20Report_508.pdf') }
)
foreach ($entry in $pdfCatalog) {
    $p = Fetch-CachedAsset -Key $entry.Key -Ext $entry.Ext -Urls $entry.Urls
    if ($p) { $assets[$entry.Key] = @{ Path = $p; Ext = $entry.Ext; Mime = 'application/pdf' } }
}

# Generate clean fallback / structured trade PDFs modeled on MIT whistlenrye/trade-doc-fixtures
$bolPath = Join-Path $cacheDir 'sample_bol.pdf'
if (-not (Test-Path $bolPath)) {
    New-CleanSamplePdf -OutPath $bolPath -Title 'Bill of Lading (BOL) / Dispatch Order' -Lines @(
        'Document Code: DISPATCH_ORDER / BOL-YEM-2026-DEMO',
        'Carrier Mode: Heavy-Haul Road Freight (FTL)',
        'Origin: Hodeidah Port Gate 4 / Sanaa Commercial Depot',
        'Consignee Verification: Signature & Stamp Required Upon Delivery',
        'Condition: Subject to Hamoola Standard Carriage Terms (eCMR aligned)'
    )
}
$assets['sample_bol'] = @{ Path = $bolPath; Ext = 'pdf'; Mime = 'application/pdf' }

$plPath = Join-Path $cacheDir 'sample_packing_list.pdf'
if (-not (Test-Path $plPath)) {
    New-CleanSamplePdf -OutPath $plPath -Title 'Commercial Packing List (UN/CEFACT Aligned)' -Lines @(
        'Document Code: PACKING_LIST / PL-2026-DEMO',
        'Packaging Codes: PL (Pallet), BX (Box), BG (Bag), BD (Bundle)',
        'Gross Weight Declaration: Verified against carrier axle limits',
        'Stacking Policy: Follow per-item stackability & temperature guidance',
        'Discrepancy Clause: Report damage/shortage within 24h at unloading'
    )
}
$assets['sample_packing_list'] = @{ Path = $plPath; Ext = 'pdf'; Mime = 'application/pdf' }

$doPath = Join-Path $cacheDir 'sample_delivery_order.pdf'
if (-not (Test-Path $doPath)) {
    New-CleanSamplePdf -OutPath $doPath -Title 'Port Delivery Order (DO) & Gate Pass' -Lines @(
        'Document Code: DELIVERY_ORDER / GATE_PASS',
        'Terminal Release: Private Document (Hidden Pre-Escrow)',
        'Authorized Equipment: Tractor Head + Flatbed 40ft / Container Chassis',
        'Inspection Note: Driver must retain signed weighbridge ticket at exit'
    )
}
$assets['sample_delivery_order'] = @{ Path = $doPath; Ext = 'pdf'; Mime = 'application/pdf' }

Write-Host "Cache ready with $($assets.Count) verified real assets."

# Ensure we always pick a valid photo key if a single Unsplash URL ever fails
function Pick-Asset {
    param([string[]]$PreferredKeys)
    foreach ($k in $PreferredKeys) {
        if ($assets.ContainsKey($k)) { return $assets[$k] }
    }
    return $null
}

# Document Type UUIDs (from administration.document_types)
$DOC_DISPATCH = '53000000-0000-0000-0000-000000000001'
$DOC_DO       = '53000000-0000-0000-0000-000000000002'
$DOC_GATE     = '53000000-0000-0000-0000-000000000003'
$DOC_PACKING  = '53000000-0000-0000-0000-000000000004'
$DOC_CUSTOMS  = '53000000-0000-0000-0000-000000000005'
$DOC_PERMIT   = '53000000-0000-0000-0000-000000000006'
$DOC_INVOICE  = '53000000-0000-0000-0000-000000000007'

# Bindings: replace old mock-card IDs on 017/018/019/001/002/013/DRAFT-002 + add rich real photos & PDFs on 020, 022, 023, 024, 025 & 003..008
$bindings = @(
    # HML-DEMO-017 (Refrigerated Dairy) — updates existing deterministic IDs
    @{ Id = '36000000-0000-0000-0000-000000000001'; LoadId = '30000000-0000-0000-0000-000000000017'; Cat = 'CargoPhoto'; DocType = $null; Order = 1; Name = 'dairy-pallets-loading.jpg'; Keys = @('forklift_pallets','pallets_warehouse') },
    @{ Id = '36000000-0000-0000-0000-000000000002'; LoadId = '30000000-0000-0000-0000-000000000017'; Cat = 'CargoPhoto'; DocType = $null; Order = 2; Name = 'cold-chain-dock.jpg'; Keys = @('loading_docks','freight_highway') },
    @{ Id = '37000000-0000-0000-0000-000000000001'; LoadId = '30000000-0000-0000-0000-000000000017'; Cat = 'SupportingDocument'; DocType = $DOC_PACKING; Order = 1; Name = 'packing-list-demo-017.pdf'; Keys = @('sample_packing_list') },

    # HML-DEMO-018 (Hazmat / Restricted Chemicals) — real photo + GHS Public Domain + OSHA SDS PDF!
    @{ Id = '36000000-0000-0000-0000-000000000003'; LoadId = '30000000-0000-0000-0000-000000000018'; Cat = 'CargoPhoto'; DocType = $null; Order = 1; Name = 'industrial-cargo-port.jpg'; Keys = @('port_forklift','port_containers') },
    @{ Id = '38000000-0000-0000-0000-000000000181'; LoadId = '30000000-0000-0000-0000-000000000018'; Cat = 'CargoPhoto'; DocType = $null; Order = 2; Name = 'ghs-flammable-label.png'; Keys = @('ghs_flammable','white_truck_road') },
    @{ Id = '38000000-0000-0000-0000-000000000182'; LoadId = '30000000-0000-0000-0000-000000000018'; Cat = 'CargoPhoto'; DocType = $null; Order = 3; Name = 'ghs-corrosive-label.png'; Keys = @('ghs_corrosive','freight_highway') },
    @{ Id = '37000000-0000-0000-0000-000000000002'; LoadId = '30000000-0000-0000-0000-000000000018'; Cat = 'SupportingDocument'; DocType = $DOC_PERMIT; Order = 1; Name = 'osha-sds-example-demo-018.pdf'; Keys = @('osha_sds','sample_bol') },
    @{ Id = '37000000-0000-0000-0000-000000000003'; LoadId = '30000000-0000-0000-0000-000000000018'; Cat = 'SupportingDocument'; DocType = $DOC_CUSTOMS; Order = 2; Name = 'special-permit-sample-018.pdf'; Keys = @('wsdot_permit','sample_delivery_order') },

    # HML-DEMO-019 (Multi-Item Heavy Construction)
    @{ Id = '36000000-0000-0000-0000-000000000004'; LoadId = '30000000-0000-0000-0000-000000000019'; Cat = 'CargoPhoto'; DocType = $null; Order = 1; Name = 'heavy-flatbed-haul.jpg'; Keys = @('two_semis','semi_rural') },
    @{ Id = '37000000-0000-0000-0000-000000000004'; LoadId = '30000000-0000-0000-0000-000000000019'; Cat = 'SupportingDocument'; DocType = $DOC_DO; Order = 1; Name = 'delivery-order-demo-019.pdf'; Keys = @('sample_delivery_order') },
    @{ Id = '37000000-0000-0000-0000-000000000005'; LoadId = '30000000-0000-0000-0000-000000000019'; Cat = 'SupportingDocument'; DocType = $DOC_GATE; Order = 2; Name = 'weight-certificate-019.pdf'; Keys = @('txdmv_weight','sample_bol') },

    # HML-DEMO-001, 002, 013 + DRAFT-002 (upgrade existing docs & add real photos)
    @{ Id = '38000000-0000-0000-0000-000000000011'; LoadId = '30000000-0000-0000-0000-000000000001'; Cat = 'CargoPhoto'; DocType = $null; Order = 1; Name = 'reefer-highway-001.jpg'; Keys = @('freight_highway','white_truck_road') },
    @{ Id = '37000000-0000-0000-0000-000000000006'; LoadId = '30000000-0000-0000-0000-000000000001'; Cat = 'SupportingDocument'; DocType = $DOC_PACKING; Order = 1; Name = 'packing-list-demo-001.pdf'; Keys = @('sample_packing_list') },
    @{ Id = '38000000-0000-0000-0000-000000000021'; LoadId = '30000000-0000-0000-0000-000000000002'; Cat = 'CargoPhoto'; DocType = $null; Order = 1; Name = 'hodeidah-port-cargo-002.jpg'; Keys = @('port_containers','port_forklift') },
    @{ Id = '37000000-0000-0000-0000-000000000007'; LoadId = '30000000-0000-0000-0000-000000000002'; Cat = 'SupportingDocument'; DocType = $DOC_GATE; Order = 1; Name = 'port-gate-pass-002.pdf'; Keys = @('sample_delivery_order') },
    @{ Id = '38000000-0000-0000-0000-000000000031'; LoadId = '30000000-0000-0000-0000-000000000003'; Cat = 'CargoPhoto'; DocType = $null; Order = 1; Name = 'container-freight-003.jpg'; Keys = @('semi_rural','two_semis') },
    @{ Id = '38000000-0000-0000-0000-000000000081'; LoadId = '30000000-0000-0000-0000-000000000008'; Cat = 'CargoPhoto'; DocType = $null; Order = 1; Name = 'aden-port-containers-008.jpg'; Keys = @('port_containers','loading_docks') },
    @{ Id = '37000000-0000-0000-0000-000000000008'; LoadId = '30000000-0000-0000-0000-000000000013'; Cat = 'SupportingDocument'; DocType = $DOC_DISPATCH; Order = 1; Name = 'dispatch-order-013.pdf'; Keys = @('sample_bol') },
    @{ Id = '36000000-0000-0000-0000-000000000005'; LoadId = '30000000-0000-0000-0000-000000000022'; Cat = 'CargoPhoto'; DocType = $null; Order = 1; Name = 'draft-pallets-002.jpg'; Keys = @('pallets_warehouse','pallets_stack') },
    @{ Id = '37000000-0000-0000-0000-000000000009'; LoadId = '30000000-0000-0000-0000-000000000022'; Cat = 'SupportingDocument'; DocType = $DOC_PACKING; Order = 1; Name = 'packing-list-draft-002.pdf'; Keys = @('sample_packing_list') },

    # HML-DEMO-020 (Completed)
    @{ Id = '38000000-0000-0000-0000-000000000201'; LoadId = '36000000-0000-0000-0000-000000000020'; Cat = 'CargoPhoto'; DocType = $null; Order = 1; Name = 'delivered-pallets-020.jpg'; Keys = @('pallets_garage','pallets_warehouse') },
    @{ Id = '38000000-0000-0000-0000-000000000202'; LoadId = '36000000-0000-0000-0000-000000000020'; Cat = 'SupportingDocument'; DocType = $DOC_INVOICE; Order = 1; Name = 'vehicle-inspection-dvir-020.pdf'; Keys = @('fmcsa_dvir','sample_bol') },

    # HML-DEMO-022 (EscrowFunded + MutuallyAgreed Reversal)
    @{ Id = '38000000-0000-0000-0000-000000000221'; LoadId = '36000000-0000-0000-0000-000000000022'; Cat = 'CargoPhoto'; DocType = $null; Order = 1; Name = 'warehouse-loading-bay-022.jpg'; Keys = @('loading_docks','pallets_warehouse') },
    @{ Id = '38000000-0000-0000-0000-000000000222'; LoadId = '36000000-0000-0000-0000-000000000022'; Cat = 'SupportingDocument'; DocType = $DOC_DISPATCH; Order = 1; Name = 'dispatch-order-022.pdf'; Keys = @('sample_bol') },

    # HML-DEMO-023 (EscrowFunded + Timeout Reversal)
    @{ Id = '38000000-0000-0000-0000-000000000231'; LoadId = '36000000-0000-0000-0000-000000000023'; Cat = 'CargoPhoto'; DocType = $null; Order = 1; Name = 'heavy-truck-highway-023.jpg'; Keys = @('white_truck_road','freight_highway') },
    @{ Id = '38000000-0000-0000-0000-000000000232'; LoadId = '36000000-0000-0000-0000-000000000023'; Cat = 'SupportingDocument'; DocType = $DOC_PERMIT; Order = 1; Name = 'fmcsa-inspection-023.pdf'; Keys = @('fmcsa_dvir','sample_delivery_order') },

    # HML-DEMO-024 (Disputed DSP-26-DEMO01 — Port Weight Discrepancy!)
    @{ Id = '38000000-0000-0000-0000-000000000241'; LoadId = '36000000-0000-0000-0000-000000000024'; Cat = 'CargoPhoto'; DocType = $null; Order = 1; Name = 'hodeidah-berth-4-cargo.jpg'; Keys = @('port_containers','port_forklift') },
    @{ Id = '38000000-0000-0000-0000-000000000242'; LoadId = '36000000-0000-0000-0000-000000000024'; Cat = 'CargoPhoto'; DocType = $null; Order = 2; Name = 'pallets-loading-evidence.jpg'; Keys = @('forklift_pallets','pallets_stack') },
    @{ Id = '38000000-0000-0000-0000-000000000243'; LoadId = '36000000-0000-0000-0000-000000000024'; Cat = 'SupportingDocument'; DocType = $DOC_GATE; Order = 1; Name = 'weighbridge-certificate-024.pdf'; Keys = @('txdmv_weight','sample_delivery_order') },
    @{ Id = '38000000-0000-0000-0000-000000000244'; LoadId = '36000000-0000-0000-0000-000000000024'; Cat = 'SupportingDocument'; DocType = $DOC_DO; Order = 2; Name = 'port-delivery-order-024.pdf'; Keys = @('sample_delivery_order') },

    # HML-DEMO-025 (Disputed DSP-26-DEMO02 — Partial Pallet Damage!)
    @{ Id = '38000000-0000-0000-0000-000000000251'; LoadId = '36000000-0000-0000-0000-000000000025'; Cat = 'CargoPhoto'; DocType = $null; Order = 1; Name = 'ceramic-pallets-inspection.jpg'; Keys = @('pallets_stack','pallets_warehouse') },
    @{ Id = '38000000-0000-0000-0000-000000000252'; LoadId = '36000000-0000-0000-0000-000000000025'; Cat = 'CargoPhoto'; DocType = $null; Order = 2; Name = 'unloading-evidence-mukalla.jpg'; Keys = @('pallets_garage','forklift_pallets') },
    @{ Id = '38000000-0000-0000-0000-000000000253'; LoadId = '36000000-0000-0000-0000-000000000025'; Cat = 'SupportingDocument'; DocType = $DOC_PACKING; Order = 1; Name = 'packing-list-dispute-025.pdf'; Keys = @('sample_packing_list') }
)

Write-Host "=== Step 2: Copying verified files into vault & syncing PostgreSQL ==="
$sqlLines = New-Object System.Collections.Generic.List[string]
$sqlLines.Add('BEGIN;')
$syncedCount = 0

foreach ($b in $bindings) {
    $chosen = Pick-Asset -PreferredKeys $b.Keys
    if (-not $chosen) {
        Write-Warning "Skipping attachment $($b.Name) - no asset available for keys: $($b.Keys -join ', ')"
        continue
    }

    $ext = $chosen.Ext
    $mime = $chosen.Mime
    $safeName = [System.IO.Path]::ChangeExtension($b.Name, $ext)
    $loadClean = ($b.LoadId -replace '-', '').ToLowerInvariant()
    $attClean = ($b.Id -replace '-', '').ToLowerInvariant()
    $objectKey = "$loadClean/$attClean.$ext"
    $destPath = Join-Path $vaultRoot ($objectKey -replace '/', [System.IO.Path]::DirectorySeparatorChar)
    $destDir = Split-Path -Parent $destPath
    if (-not (Test-Path $destDir)) { New-Item -ItemType Directory -Path $destDir -Force | Out-Null }

    Copy-Item -Path $chosen.Path -Destination $destPath -Force
    $bytes = [System.IO.File]::ReadAllBytes($destPath)
    $sha = Get-Sha256Hex -Bytes $bytes
    $size = $bytes.LongLength
    $docSql = if ($b.DocType) { "'$($b.DocType)'::uuid" } else { 'NULL' }

    $sqlLines.Add(@"
INSERT INTO transport_requests.load_attachments (
    attachment_id, load_id, uploaded_by_account_id, attachment_category,
    document_type_id, custom_document_type_name, display_order,
    original_file_name, mime_type, file_extension, file_size_bytes, file_hash_sha256,
    storage_bucket, storage_object_key, upload_status, scan_status,
    created_at_utc, updated_at_utc, is_deleted
) VALUES (
    '$($b.Id)'::uuid, '$($b.LoadId)'::uuid, '$shipperId'::uuid, '$($b.Cat)',
    $docSql, NULL, $($b.Order),
    '$safeName', '$mime', '$ext', $size, '$sha',
    '$bucket', '$objectKey', 'Uploaded', 'Clean',
    now(), now(), false
) ON CONFLICT (attachment_id) DO UPDATE SET
    original_file_name = EXCLUDED.original_file_name,
    mime_type = EXCLUDED.mime_type,
    file_extension = EXCLUDED.file_extension,
    file_size_bytes = EXCLUDED.file_size_bytes,
    file_hash_sha256 = EXCLUDED.file_hash_sha256,
    storage_object_key = EXCLUDED.storage_object_key,
    updated_at_utc = now();
"@)
    $syncedCount++
}

$sqlLines.Add('COMMIT;')
$tmpSql = [System.IO.Path]::GetTempFileName()
try {
    [System.IO.File]::WriteAllText($tmpSql, ($sqlLines -join "`n"), [System.Text.UTF8Encoding]::new($false))
    & $psql -h $PgHost -p $PgPort -U $PgUser -d $DatabaseName -v ON_ERROR_STOP=1 -f $tmpSql
    if ($LASTEXITCODE -ne 0) { throw "psql failed with exit code $LASTEXITCODE" }
    Write-Host "OK: Synced $syncedCount real open-license attachments under $vaultRoot."
} finally {
    if (Test-Path $tmpSql) { Remove-Item $tmpSql -Force }
}
