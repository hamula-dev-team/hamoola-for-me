# =============================================================================
# Hamoola Local Development Demo Attachments Generator (DEV ONLY)
#
# Generates valid, magic-byte-verified PNG cargo photos and minimal readable PDF
# supporting documents directly inside LocalLoadAttachmentStorage's vault:
#   Hamoola-Backend/Hamoola.API/App_Data/load-attachments/{loadId:N}/{attachmentId:N}.{ext}
#
# Computes real SHA-256 hashes and byte sizes, then idempotently inserts rows
# into transport_requests.load_attachments (ON CONFLICT DO NOTHING).
#
# Zero external dependencies, zero binary bloat committed to Git!
# =============================================================================
[CmdletBinding()]
param(
    [string]$DatabaseName = 'hamoola_db_test',
    [string]$PgHost = 'localhost',
    [int]$PgPort = 5432,
    [string]$PgUser = 'postgres'
)

$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.Drawing

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$vaultRoot = [System.IO.Path]::GetFullPath((Join-Path $scriptDir '..\Hamoola.API\App_Data\load-attachments'))
$shipperId = '20000000-0000-0000-0000-000000000101'
$bucket = 'local-dev-vault'

$psql = (Get-ChildItem 'C:\Program Files\PostgreSQL\*\bin\psql.exe' | Sort-Object FullName -Descending | Select-Object -First 1).FullName
if (-not $psql) {
    throw 'psql.exe not found under C:\Program Files\PostgreSQL\*\bin\psql.exe'
}

# Read DB password from dotnet user-secrets ONLY in memory (never printed!)
$apiProj = Join-Path $scriptDir '..\Hamoola.API\Hamoola.API.csproj'
$pgPassword = $env:PGPASSWORD
if (-not $pgPassword) {
    $secrets = & dotnet user-secrets list --project $apiProj 2>$null
    $connLine = $secrets | Where-Object { $_ -match '^Database:ConnectionString|^ConnectionStrings:HamoolaDb|^ConnectionStrings:DefaultConnection' } | Select-Object -First 1
    if ($connLine -match 'Password=([^;\r\n]+)') {
        $pgPassword = $Matches[1].Trim()
    }
}
if ($pgPassword) {
    $env:PGPASSWORD = $pgPassword
}

function New-DemoPngCard {
    param(
        [string]$Path,
        [string]$LoadNumber,
        [string]$Title,
        [string]$Subtitle,
        [string]$AccentHex = '#0F5C6E'
    )
    $dir = Split-Path -Parent $Path
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }

    $bmp = New-Object System.Drawing.Bitmap 800, 480
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAlias

    $bgColor = [System.Drawing.ColorTranslator]::FromHtml('#F4F4F7')
    $surface = [System.Drawing.Color]::White
    $accent = [System.Drawing.ColorTranslator]::FromHtml($AccentHex)
    $ink = [System.Drawing.ColorTranslator]::FromHtml('#18181B')
    $muted = [System.Drawing.ColorTranslator]::FromHtml('#52525B')
    $border = [System.Drawing.ColorTranslator]::FromHtml('#D4D4D8')

    $g.Clear($bgColor)
    $rect = New-Object System.Drawing.Rectangle 36, 36, 728, 408
    $g.FillRectangle((New-Object System.Drawing.SolidBrush $surface), $rect)
    $g.DrawRectangle((New-Object System.Drawing.Pen $border, 2), $rect)

    # Top accent header bar
    $g.FillRectangle((New-Object System.Drawing.SolidBrush $accent), 36, 36, 728, 86)

    $fontBrand = New-Object System.Drawing.Font('Segoe UI', 16, [System.Drawing.FontStyle]::Bold)
    $fontCode = New-Object System.Drawing.Font('Consolas', 18, [System.Drawing.FontStyle]::Bold)
    $fontTitle = New-Object System.Drawing.Font('Segoe UI', 24, [System.Drawing.FontStyle]::Bold)
    $fontSub = New-Object System.Drawing.Font('Segoe UI', 14, [System.Drawing.FontStyle]::Regular)
    $fontFoot = New-Object System.Drawing.Font('Segoe UI', 11, [System.Drawing.FontStyle]::Regular)

    $g.DrawString('HAMOOLA  |  CARGO PHOTO (DEV SAMPLE)', $fontBrand, [System.Drawing.Brushes]::White, 64, 64)
    $g.DrawString($LoadNumber, $fontCode, [System.Drawing.Brushes]::White, 540, 62)

    $g.DrawString($Title, $fontTitle, (New-Object System.Drawing.SolidBrush $ink), 64, 178)
    $g.DrawString($Subtitle, $fontSub, (New-Object System.Drawing.SolidBrush $muted), 64, 240)

    # Pallet / Freight icon block
    $iconRect = New-Object System.Drawing.Rectangle 64, 300, 672, 2
    $g.FillRectangle((New-Object System.Drawing.SolidBrush $border), $iconRect)
    $g.DrawString('Verified Magic-Byte PNG  -  Local Dev Vault  -  Safe Non-Production Sample', $fontFoot, (New-Object System.Drawing.SolidBrush $muted), 64, 326)
    $g.DrawString('Replace with real shipment photography before production launch.', $fontFoot, (New-Object System.Drawing.SolidBrush $muted), 64, 356)

    $bmp.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose()
    $bmp.Dispose()
}

function New-DemoPdfDoc {
    param(
        [string]$Path,
        [string]$LoadNumber,
        [string]$DocTitle,
        [string]$BodyLine
    )
    $dir = Split-Path -Parent $Path
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }

    $escTitle = ($DocTitle -replace '[()\\]', ' ')
    $escBody = ($BodyLine -replace '[()\\]', ' ')
    $escLoad = ($LoadNumber -replace '[()\\]', ' ')

    $stream = "BT /F1 18 Tf 50 740 Td (Hamoola Logistics - Supporting Document) Tj /F1 14 Tf 0 -36 Td (Load Reference: $escLoad) Tj 0 -26 Td (Document: $escTitle) Tj /F1 11 Tf 0 -32 Td ($escBody) Tj 0 -24 Td (DEV SAMPLE ONLY - Stored privately outside public marketplace.) Tj ET"
    $streamLen = [System.Text.Encoding]::ASCII.GetByteCount($stream)

    $obj1 = "1 0 obj`n<< /Type /Catalog /Pages 2 0 R >>`nendobj`n"
    $obj2 = "2 0 obj`n<< /Type /Pages /Kids [3 0 R] /Count 1 >>`nendobj`n"
    $obj3 = "3 0 obj`n<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents 5 0 R >>`nendobj`n"
    $obj4 = "4 0 obj`n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>`nendobj`n"
    $obj5 = "5 0 obj`n<< /Length $streamLen >>`nstream`n$stream`nendstream`nendobj`n"

    $header = "%PDF-1.4`n"
    $o1 = $header.Length
    $o2 = $o1 + $obj1.Length
    $o3 = $o2 + $obj2.Length
    $o4 = $o3 + $obj3.Length
    $o5 = $o4 + $obj4.Length
    $xrefPos = $o5 + $obj5.Length

    $xref = "xref`n0 6`n" +
        "0000000000 65535 f `n" +
        ("{0:D10} 00000 n `n" -f $o1) +
        ("{0:D10} 00000 n `n" -f $o2) +
        ("{0:D10} 00000 n `n" -f $o3) +
        ("{0:D10} 00000 n `n" -f $o4) +
        ("{0:D10} 00000 n `n" -f $o5)

    $trailer = "trailer`n<< /Size 6 /Root 1 0 R >>`nstartxref`n$xrefPos`n%%EOF`n"
    $pdfContent = $header + $obj1 + $obj2 + $obj3 + $obj4 + $obj5 + $xref + $trailer
    [System.IO.File]::WriteAllBytes($Path, [System.Text.Encoding]::ASCII.GetBytes($pdfContent))
}

$items = @(
    # HML-DEMO-017 (Refrigerated Dairy — matches snapshotPayload cargoPhotos IDs 0001 & 0002)
    @{ Id = '36000000-0000-0000-0000-000000000001'; LoadId = '30000000-0000-0000-0000-000000000017'; LoadNum = 'HML-DEMO-017'; Category = 'CargoPhoto'; DocTypeId = $null; Order = 1; Name = 'dairy-pallets-front.png'; Ext = 'png'; Mime = 'image/png'; Title = 'Refrigerated Dairy Pallets'; Sub = '24 Pallets | Temp: 2-6 C Continuous | Non-Stackable'; Color = '#0F5C6E' },
    @{ Id = '36000000-0000-0000-0000-000000000002'; LoadId = '30000000-0000-0000-0000-000000000017'; LoadNum = 'HML-DEMO-017'; Category = 'CargoPhoto'; DocTypeId = $null; Order = 2; Name = 'reefer-temp-gauge.png'; Ext = 'png'; Mime = 'image/png'; Title = 'Pre-Cooling Gauge Sample'; Sub = 'Target set-point verified before dispatch loading'; Color = '#0E7490' },
    @{ Id = '37000000-0000-0000-0000-000000000001'; LoadId = '30000000-0000-0000-0000-000000000017'; LoadNum = 'HML-DEMO-017'; Category = 'SupportingDocument'; DocTypeId = '53000000-0000-0000-0000-000000000004'; Order = 1; Name = 'packing-list-demo-017.pdf'; Ext = 'pdf'; Mime = 'application/pdf'; Title = 'Packing List (PACKING_LIST)'; Sub = '24 refrigerated dairy pallets - gross weight 14,400 kg.' },

    # HML-DEMO-018 (Restricted Chemicals — matches snapshotPayload cargoPhoto ID 0003)
    @{ Id = '36000000-0000-0000-0000-000000000003'; LoadId = '30000000-0000-0000-0000-000000000018'; LoadNum = 'HML-DEMO-018'; Category = 'CargoPhoto'; DocTypeId = $null; Order = 1; Name = 'industrial-drums.png'; Ext = 'png'; Mime = 'image/png'; Title = 'Sealed Industrial Drums'; Sub = '80 Barrels | Special Permit & HSE PPE Required'; Color = '#9A3412' },
    @{ Id = '37000000-0000-0000-0000-000000000002'; LoadId = '30000000-0000-0000-0000-000000000018'; LoadNum = 'HML-DEMO-018'; Category = 'SupportingDocument'; DocTypeId = '53000000-0000-0000-0000-000000000006'; Order = 1; Name = 'transit-permit-demo-018.pdf'; Ext = 'pdf'; Mime = 'application/pdf'; Title = 'Transit / Special Permit (TRANSIT_PERMIT)'; Sub = 'Hazardous / restricted material movement authorization.' },
    @{ Id = '37000000-0000-0000-0000-000000000003'; LoadId = '30000000-0000-0000-0000-000000000018'; LoadNum = 'HML-DEMO-018'; Category = 'SupportingDocument'; DocTypeId = '53000000-0000-0000-0000-000000000005'; Order = 2; Name = 'customs-declaration-demo-018.pdf'; Ext = 'pdf'; Mime = 'application/pdf'; Title = 'Customs Declaration (CUSTOMS_DECLARATION)'; Sub = 'Border crossing clearance sample - Al-Wadiah Port.' },

    # HML-DEMO-019 (Multi-Item Construction — matches snapshotPayload cargoPhoto ID 0004)
    @{ Id = '36000000-0000-0000-0000-000000000004'; LoadId = '30000000-0000-0000-0000-000000000019'; LoadNum = 'HML-DEMO-019'; Category = 'CargoPhoto'; DocTypeId = $null; Order = 1; Name = 'steel-rebar-bundles.png'; Ext = 'png'; Mime = 'image/png'; Title = 'Steel Rebar & Pipes (2 Items)'; Sub = '12m Bundles | Crane Offload & Chains Required'; Color = '#3B2878' },
    @{ Id = '37000000-0000-0000-0000-000000000004'; LoadId = '30000000-0000-0000-0000-000000000019'; LoadNum = 'HML-DEMO-019'; Category = 'SupportingDocument'; DocTypeId = '53000000-0000-0000-0000-000000000002'; Order = 1; Name = 'delivery-order-demo-019.pdf'; Ext = 'pdf'; Mime = 'application/pdf'; Title = 'Container / Port Delivery Order (DO)'; Sub = 'Hodeidah Port release authorization - private pre-escrow.' },
    @{ Id = '37000000-0000-0000-0000-000000000005'; LoadId = '30000000-0000-0000-0000-000000000019'; LoadNum = 'HML-DEMO-019'; Category = 'SupportingDocument'; DocTypeId = '53000000-0000-0000-0000-000000000003'; Order = 2; Name = 'gate-pass-demo-019.pdf'; Ext = 'pdf'; Mime = 'application/pdf'; Title = 'Port Gate Pass (GATE_PASS)'; Sub = 'Authorized entry gate pass for heavy flatbed pickup.' },

    # Existing loads (001, 002, 013) + Rich Draft (DRAFT-002) for ShipperWeb & AdminWeb preview
    @{ Id = '37000000-0000-0000-0000-000000000006'; LoadId = '30000000-0000-0000-0000-000000000001'; LoadNum = 'HML-DEMO-001'; Category = 'SupportingDocument'; DocTypeId = '53000000-0000-0000-0000-000000000004'; Order = 1; Name = 'packing-list-demo-001.pdf'; Ext = 'pdf'; Mime = 'application/pdf'; Title = 'Packing List (HML-DEMO-001)'; Sub = '620 cartons chilled food & beverages.' },
    @{ Id = '37000000-0000-0000-0000-000000000007'; LoadId = '30000000-0000-0000-0000-000000000002'; LoadNum = 'HML-DEMO-002'; Category = 'SupportingDocument'; DocTypeId = '53000000-0000-0000-0000-000000000003'; Order = 1; Name = 'port-gate-pass-demo-002.pdf'; Ext = 'pdf'; Mime = 'application/pdf'; Title = 'Port Gate Pass (HML-DEMO-002)'; Sub = 'Cement & steel pickup from Hodeidah Port.' },
    @{ Id = '37000000-0000-0000-0000-000000000008'; LoadId = '30000000-0000-0000-0000-000000000013'; LoadNum = 'HML-DEMO-013'; Category = 'SupportingDocument'; DocTypeId = '53000000-0000-0000-0000-000000000001'; Order = 1; Name = 'dispatch-order-demo-013.pdf'; Ext = 'pdf'; Mime = 'application/pdf'; Title = 'Private Dispatch Order (HML-DEMO-013)'; Sub = 'Confidential warehouse gate instructions hidden pre-escrow.' },
    @{ Id = '36000000-0000-0000-0000-000000000005'; LoadId = '30000000-0000-0000-0000-000000000022'; LoadNum = 'HML-DRAFT-002'; Category = 'CargoPhoto'; DocTypeId = $null; Order = 1; Name = 'draft-dairy-cargo.png'; Ext = 'png'; Mime = 'image/png'; Title = 'Draft Cargo Preview'; Sub = '16 Chilled Pallets - Ready to Publish'; Color = '#0F5C6E' },
    @{ Id = '37000000-0000-0000-0000-000000000009'; LoadId = '30000000-0000-0000-0000-000000000022'; LoadNum = 'HML-DRAFT-002'; Category = 'SupportingDocument'; DocTypeId = '53000000-0000-0000-0000-000000000004'; Order = 1; Name = 'packing-list-draft-002.pdf'; Ext = 'pdf'; Mime = 'application/pdf'; Title = 'Draft Packing List'; Sub = 'Complete optional metadata sample for draft publishing flow.' }
)

$sqlLines = New-Object System.Collections.Generic.List[string]
$sqlLines.Add('BEGIN;')

foreach ($it in $items) {
    $loadGuidClean = ($it.LoadId -replace '-', '').ToLowerInvariant()
    $attGuidClean = ($it.Id -replace '-', '').ToLowerInvariant()
    $objectKey = "$loadGuidClean/$attGuidClean.$($it.Ext)"
    $fullPath = Join-Path $vaultRoot ($objectKey -replace '/', [System.IO.Path]::DirectorySeparatorChar)

    if ($it.Ext -eq 'png') {
        New-DemoPngCard -Path $fullPath -LoadNumber $it.LoadNum -Title $it.Title -Subtitle $it.Sub -AccentHex $it.Color
    } else {
        New-DemoPdfDoc -Path $fullPath -LoadNumber $it.LoadNum -DocTitle $it.Title -BodyLine $it.Sub
    }

    $bytes = [System.IO.File]::ReadAllBytes($fullPath)
    $shaProvider = [System.Security.Cryptography.SHA256]::Create()
    try {
        $sha = [System.BitConverter]::ToString($shaProvider.ComputeHash($bytes)).Replace('-', '').ToLowerInvariant()
    } finally {
        $shaProvider.Dispose()
    }
    $size = $bytes.LongLength
    $docTypeSql = if ($it.DocTypeId) { "'$($it.DocTypeId)'::uuid" } else { 'NULL' }

    $sqlLines.Add(@"
INSERT INTO transport_requests.load_attachments (
    attachment_id, load_id, uploaded_by_account_id, attachment_category,
    document_type_id, custom_document_type_name, display_order,
    original_file_name, mime_type, file_extension, file_size_bytes, file_hash_sha256,
    storage_bucket, storage_object_key, upload_status, scan_status,
    created_at_utc, updated_at_utc, is_deleted
) VALUES (
    '$($it.Id)'::uuid, '$($it.LoadId)'::uuid, '$shipperId'::uuid, '$($it.Category)',
    $docTypeSql, NULL, $($it.Order),
    '$($it.Name)', '$($it.Mime)', '$($it.Ext)', $size, '$sha',
    '$bucket', '$objectKey', 'Uploaded', 'Clean',
    now(), now(), false
) ON CONFLICT (attachment_id) DO NOTHING;
"@)
}

$sqlLines.Add('COMMIT;')
$sqlBatch = $sqlLines -join "`n"

$tmpSql = [System.IO.Path]::GetTempFileName()
try {
    [System.IO.File]::WriteAllText($tmpSql, $sqlBatch, [System.Text.UTF8Encoding]::new($false))
    & $psql -h $PgHost -p $PgPort -U $PgUser -d $DatabaseName -v ON_ERROR_STOP=1 -f $tmpSql
    if ($LASTEXITCODE -ne 0) {
        throw "psql failed with exit code $LASTEXITCODE"
    }
    Write-Host "OK: Generated $($items.Count) demo attachments under $vaultRoot and synced DB rows."
} finally {
    if (Test-Path $tmpSql) { Remove-Item $tmpSql -Force }
}
