[CmdletBinding()]
param(
    [switch]$Step1PushRestructurePr,
    [switch]$Step2CleanupAndPushSubsystems
)

$ErrorActionPreference = 'Stop'

function Invoke-Git {
    param([Parameter(Mandatory)][string[]]$Args)
    & git @Args
    if ($LASTEXITCODE -ne 0) {
        throw ("git " + ($Args -join ' ') + " failed with exit code $LASTEXITCODE")
    }
}

if (-not $Step1PushRestructurePr -and -not $Step2CleanupAndPushSubsystems) {
    Write-Host @"
Usage:
  1) Push the restructure branch and open PR to main:
     powershell -ExecutionPolicy Bypass -File ./scripts/sync-github-branches.ps1 -Step1PushRestructurePr

  2) AFTER merging the PR into main on GitHub, pull main and clean obsolete remote branches + push the 6 clean branches (5 frontend/* + Hamoola/Backend):
     powershell -ExecutionPolicy Bypass -File ./scripts/sync-github-branches.ps1 -Step2CleanupAndPushSubsystems
"@
    exit 0
}

if ($Step1PushRestructurePr) {
    Write-Host "Pushing chore/platform-restructure-2026-12-05 to origin..."
    Invoke-Git -Args @('push', '-u', 'origin', 'chore/platform-restructure-2026-12-05')
    Write-Host "`nOpen Pull Request on GitHub (base: main <- compare: chore/platform-restructure-2026-12-05):"
    Write-Host "  https://github.com/hamula-dev-team/HamoolaProject/pull/new/chore/platform-restructure-2026-12-05"
}

if ($Step2CleanupAndPushSubsystems) {
    Write-Host "Updating local main from origin/main..."
    Invoke-Git -Args @('checkout', 'main')
    Invoke-Git -Args @('pull', '--ff-only', 'origin', 'main')

    $obsoleteRemote = @(
        'Hamoola/Backend',
        'chore/repo-governance-and-ci',
        'docs/a0-account-verification-decisions',
        'docs/backend-decisions-scenarios',
        'docs/decisions-shiha-sync-2026-11-30',
        'docs/dev-workflow-and-guides',
        'feat/admin-web/verification-cases-alignment',
        'feat/backend/account-verification-alignment',
        'feat/backend/shiha-sync-2026-11-30',
        'feat/mobile/account-verification-alignment',
        'feat/mobile/shiha-sync-2026-11-30',
        'feat/office-web/api-endpoints-alignment',
        'frontend/office-web',
        'frontend/admin-web',
        'frontend/mobile',
        'chore/platform-restructure-2026-12-05'
    )

    foreach ($b in $obsoleteRemote) {
        & git ls-remote --exit-code --heads origin $b 2>$null | Out-Null
        if ($LASTEXITCODE -eq 0) {
            Write-Host "Deleting obsolete remote branch: origin/$b"
            Invoke-Git -Args @('push', 'origin', '--delete', $b)
        }
    }

    $keepBranches = @(
        'frontend/main-web',
        'frontend/shipper-web',
        'frontend/partner-web',
        'frontend/admin-web',
        'frontend/mobile',
        'Hamoola/Backend'
    )

    $wtLines = & git worktree list --porcelain
    $branchWorktrees = @{}
    $currentWt = $null
    foreach ($line in $wtLines) {
        if ($line -match '^worktree (.+)$') {
            $currentWt = $Matches[1].Trim()
        }
        elseif ($line -match '^branch refs/heads/(.+)$' -and $currentWt) {
            $branchWorktrees[$Matches[1].Trim()] = $currentWt
            $currentWt = $null
        }
    }

    foreach ($b in $keepBranches) {
        Write-Host "Aligning and pushing $b from main..."
        if ($branchWorktrees.ContainsKey($b)) {
            $wtPath = $branchWorktrees[$b]
            $dirty = & git -C $wtPath status --porcelain
            if ($dirty) {
                throw "Worktree '$wtPath' ($b) has uncommitted changes. Commit or stash them before syncing."
            }
            & git -C $wtPath merge --ff-only main 2>$null
            if ($LASTEXITCODE -ne 0) {
                Invoke-Git -Args @('-C', $wtPath, 'merge', '--no-edit', 'main')
            }
        }
        else {
            Invoke-Git -Args @('branch', '-f', $b, 'main')
        }
        Invoke-Git -Args @('push', '-u', 'origin', $b)
    }

    Write-Host "`nAll remote branches synchronized cleanly without force-push!"
}
