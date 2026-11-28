[CmdletBinding()]
param(
    [string]$BranchName = ("release/sync-" + (Get-Date -Format "yyyy-MM-dd-HHmm")),
    [switch]$DryRun,
    [switch]$SkipFetch
)

$ErrorActionPreference = 'Stop'

function Invoke-Git {
    param([Parameter(Mandatory)][string[]]$Args, [string]$WorkingDir)
    $prevPref = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        if ($WorkingDir) {
            $output = & git -C $WorkingDir @Args 2>&1
        } else {
            $output = & git @Args 2>&1
        }
        $exitCode = $LASTEXITCODE
    }
    finally {
        $ErrorActionPreference = $prevPref
    }
    if ($exitCode -ne 0) {
        throw ("git " + ($Args -join ' ') + " failed:`n" + ($output -join "`n"))
    }
    return $output
}

$repoRoot = (Invoke-Git -Args @('rev-parse', '--show-toplevel')).Trim()
$tmpWt = Join-Path $env:TEMP ("hamoola-release-wt-" + [Guid]::NewGuid().ToString('N').Substring(0, 8))
$tmpTar = Join-Path $env:TEMP ("hamoola-release-tar-" + [Guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Force -Path $tmpTar | Out-Null

$createdBranch = $false
$pushed = $false

try {
    if (-not $SkipFetch) {
        Write-Host "Fetching latest branches from origin..."
        Invoke-Git -Args @('fetch', 'origin', '--prune') -WorkingDir $repoRoot | Out-Null
    }

    $existingRemote = & git -C $repoRoot ls-remote --heads origin $BranchName
    if ($LASTEXITCODE -ne 0) { throw "Failed querying origin heads." }
    if ($existingRemote -and -not $DryRun) {
        throw "Remote branch 'origin/$BranchName' already exists. Pass a different -BranchName."
    }

    Write-Host "Creating isolated worktree from origin/main on branch '$BranchName'..."
    Invoke-Git -Args @('worktree', 'add', '-B', $BranchName, $tmpWt, 'origin/main') -WorkingDir $repoRoot | Out-Null
    $createdBranch = $true

    $syncTargets = @(
        @{ Branch = 'origin/frontend/admin-web';  SourcePath = 'AdminWeb';                    TargetSubdir = '.' },
        @{ Branch = 'origin/frontend/mobile';     SourcePath = 'Mobile';                      TargetSubdir = '.' },
        @{ Branch = 'origin/frontend/office-web'; SourcePath = 'OfficeWeb';                   TargetSubdir = '.' },
        @{ Branch = 'origin/Hamoola/Backend';     SourcePath = 'Hamoola-Backend';             TargetSubdir = '.' },
        @{ Branch = 'origin/docs/backend-decisions-scenarios'; SourcePath = 'backend-decisions-scenarios'; TargetSubdir = 'docs' }
    )

    foreach ($item in $syncTargets) {
        $removeTarget = if ($item.TargetSubdir -eq '.') { $item.SourcePath } else { Join-Path $item.TargetSubdir $item.SourcePath }
        $tarPath = Join-Path $tmpTar ($item.SourcePath + '.tar')
        $extractDir = if ($item.TargetSubdir -eq '.') { $tmpWt } else { Join-Path $tmpWt $item.TargetSubdir }

        if (-not (Test-Path $extractDir)) {
            New-Item -ItemType Directory -Force -Path $extractDir | Out-Null
        }

        Write-Host "Syncing $($removeTarget.Replace('\', '/')) from $($item.Branch)..."
        Invoke-Git -Args @('rm', '-rf', '--ignore-unmatch', $removeTarget.Replace('\', '/')) -WorkingDir $tmpWt | Out-Null
        Invoke-Git -Args @('archive', '--format=tar', '-o', $tarPath, $item.Branch, $item.SourcePath) -WorkingDir $repoRoot | Out-Null
        & tar -xf $tarPath -C $extractDir
        if ($LASTEXITCODE -ne 0) {
            throw "Failed extracting archive $tarPath"
        }
    }

    Invoke-Git -Args @('add', '-A') -WorkingDir $tmpWt | Out-Null

    $stagedFiles = & git -C $tmpWt diff --cached --name-only
    if ($LASTEXITCODE -ne 0) { throw "Failed listing staged files." }

    foreach ($file in $stagedFiles) {
        if ($file -match '(^|/)\.env(\.|$)' -and $file -notmatch '(^|/)\.env\.example$') {
            throw "SECURITY GUARD: Refusing to stage environment secret file '$file'."
        }
        if ($file -match 'google-maps-key|HamoolaStorage|\.(pfx|pem|key)$') {
            throw "SECURITY GUARD: Refusing to stage sensitive artifact '$file'."
        }
    }

    $shortStat = (& git -C $tmpWt diff --cached --shortstat) -join "`n"
    if ([string]::IsNullOrWhiteSpace($shortStat)) {
        Write-Host "origin/main is already completely synchronized with all 5 isolated branches. Nothing to PR."
        return
    }

    Write-Host "Summary of assembled changes against origin/main:"
    Write-Host "  $shortStat"

    if ($DryRun) {
        Write-Host "`n[DryRun] Top 30 changed paths:"
        & git -C $tmpWt status --short | Select-Object -First 30
        Write-Host "`n[DryRun] Completed safely without committing or pushing."
        return
    }

    Invoke-Git -Args @('commit', '-m', 'feat(release): sync main platform with latest Backend, AdminWeb, OfficeWeb, Mobile, and docs') -WorkingDir $tmpWt | Out-Null
    Invoke-Git -Args @('push', '-u', 'origin', $BranchName) -WorkingDir $tmpWt | Out-Null
    $pushed = $true

    $remoteUrl = (Invoke-Git -Args @('remote', 'get-url', 'origin') -WorkingDir $repoRoot).Trim() -replace '\.git$', ''
    Write-Host "`nPushed branch '$BranchName' cleanly to origin."
    if ($remoteUrl -match '^https://github\.com/') {
        Write-Host "Open Pull Request (base: main <- compare: $BranchName):"
        Write-Host "  $remoteUrl/pull/new/$BranchName"
    }
}
finally {
    if (Test-Path $tmpWt) {
        & git -C $repoRoot worktree remove --force $tmpWt 2>$null | Out-Null
        if (Test-Path $tmpWt) { Remove-Item -Recurse -Force $tmpWt -ErrorAction SilentlyContinue }
    }
    if (Test-Path $tmpTar) {
        Remove-Item -Recurse -Force $tmpTar -ErrorAction SilentlyContinue
    }
    & git -C $repoRoot worktree prune 2>$null | Out-Null
    if ($createdBranch -and -not $pushed) {
        & git -C $repoRoot branch -D $BranchName 2>$null | Out-Null
    }
}
