[CmdletBinding()]
param(
    [string]$WorktreesRoot,
    [switch]$SkipFetch
)

$ErrorActionPreference = 'Stop'

function Invoke-Git {
    param([Parameter(Mandatory)][string[]]$Args, [string]$WorkingDir)
    $prevPref = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $output = if ($WorkingDir) { & git -C $WorkingDir @Args 2>&1 } else { & git @Args 2>&1 }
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
if ([string]::IsNullOrWhiteSpace($WorktreesRoot)) {
    $parentDir = Split-Path -Parent $repoRoot
    $WorktreesRoot = Join-Path $parentDir 'Hamoola-Worktrees'
}

Invoke-Git -Args @('config', '--global', 'fetch.prune', 'true') | Out-Null

if (-not $SkipFetch) {
    Write-Host "Fetching latest branches from origin..."
    Invoke-Git -Args @('fetch', 'origin', '--all', '--prune') -WorkingDir $repoRoot | Out-Null
}

New-Item -ItemType Directory -Force -Path $WorktreesRoot | Out-Null

$targets = @(
    @{ Name = 'MainWeb';    Branch = 'frontend/main-web' },
    @{ Name = 'ShipperWeb'; Branch = 'frontend/shipper-web' },
    @{ Name = 'PartnerWeb'; Branch = 'frontend/partner-web' },
    @{ Name = 'AdminWeb';   Branch = 'frontend/admin-web' },
    @{ Name = 'Mobile';     Branch = 'frontend/mobile' },
    @{ Name = 'Backend';    Branch = 'Hamoola/Backend' }
)

$existingWorktrees = Invoke-Git -Args @('worktree', 'list', '--porcelain') -WorkingDir $repoRoot
$registeredBranches = @{}
foreach ($line in $existingWorktrees) {
    if ($line -match '^branch refs/heads/(.+)$') {
        $registeredBranches[$Matches[1].Trim()] = $true
    }
}

foreach ($t in $targets) {
    $wtPath = Join-Path $WorktreesRoot $t.Name
    $branch = $t.Branch

    if ($registeredBranches.ContainsKey($branch)) {
        Write-Host "[OK] Branch '$branch' already has an active worktree."
        continue
    }

    if (Test-Path $wtPath) {
        Write-Host "[SKIP] Folder '$wtPath' already exists on disk."
        continue
    }

    & git -C $repoRoot show-ref --verify --quiet "refs/heads/$branch" 2>$null
    $localExists = ($LASTEXITCODE -eq 0)
    if ($localExists) {
        Write-Host "Creating worktree '$wtPath' -> '$branch'..."
        Invoke-Git -Args @('worktree', 'add', $wtPath, $branch) -WorkingDir $repoRoot | Out-Null
    } else {
        Write-Host "Creating worktree '$wtPath' from origin/$branch (or main)..."
        & git -C $repoRoot show-ref --verify --quiet "refs/remotes/origin/$branch" 2>$null
        if ($LASTEXITCODE -eq 0) {
            Invoke-Git -Args @('worktree', 'add', '-b', $branch, $wtPath, "origin/$branch") -WorkingDir $repoRoot | Out-Null
        } else {
            Invoke-Git -Args @('worktree', 'add', '-b', $branch, $wtPath, "main") -WorkingDir $repoRoot | Out-Null
        }
    }
}

Write-Host "`nActive git worktrees:"
Invoke-Git -Args @('worktree', 'list') -WorkingDir $repoRoot | ForEach-Object { Write-Host "  $_" }
