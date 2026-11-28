# ==============================================================================
# Hamoola Platform — GitHub Labels Setup Script
# 
# تقوم هذه السكربت بإنشاء أو تحديث جميع الـ Labels المعتمدة في المستودع
# باستخدام GitHub CLI (gh) بناءً على ملف .github/labels.json.
# ==============================================================================

[CmdletBinding()]
param(
    [string]$Repo = ""
)

$labelsFile = Join-Path $PSScriptRoot "..\\.github\\labels.json"

if (-not (Test-Path $labelsFile)) {
    Write-Error "الملف .github/labels.json غير موجود في: $labelsFile"
    exit 1
}

$labels = Get-Content -Raw $labelsFile | ConvertFrom-Json

Write-Host "بدء تكوين $($labels.Count) تصنيفاً (Labels) في المستودع..." -ForegroundColor Cyan

$repoParam = ""
if ($Repo -ne "") {
    $repoParam = "--repo $Repo"
}

foreach ($l in $labels) {
    Write-Host "تطبيق التصنيف: $($l.name) [Color: #$($l.color)]..." -ForegroundColor Yellow
    
    # محاولة الإنشاء أو التعديل
    if ($Repo -ne "") {
        gh label create "$($l.name)" --color "$($l.color)" --description "$($l.description)" --force --repo $Repo 2>$null
    } else {
        gh label create "$($l.name)" --color "$($l.color)" --description "$($l.description)" --force 2>$null
    }
}

Write-Host "اكتمل إعداد التصنيفات بنجاح!" -ForegroundColor Green
