using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Hamoola.Administration.Infrastructure.Services;

public sealed class VerificationClaimService : IVerificationClaimService
{
    private readonly AdministrationDbContext _dbContext;
    private readonly ILogger<VerificationClaimService> _logger;

    public VerificationClaimService(
        AdministrationDbContext dbContext,
        ILogger<VerificationClaimService> logger)
    {
        _dbContext = dbContext;
        _logger = logger;
    }

    public async Task<ClaimCaseResponseDto> ClaimCaseAsync(
        Guid caseId,
        Guid reviewerId,
        string reviewerName,
        CancellationToken cancellationToken = default)
    {
        var now = DateTimeOffset.UtcNow;

        var vCase = await _dbContext.VerificationCases
            .Include(c => c.Claims)
            .FirstOrDefaultAsync(c => c.Id == caseId, cancellationToken);

        if (vCase is null)
        {
            throw new KeyNotFoundException($"Verification case {caseId} not found.");
        }

        if (vCase.Status is VerificationCaseStatus.Completed or VerificationCaseStatus.RejectedWaitingAction)
        {
            throw new InvalidOperationException($"Cannot claim case in {vCase.Status} status.");
        }

        var currentClaim = vCase.Claims
            .FirstOrDefault(c => c.Id == vCase.ActiveClaimId && c.Status == VerificationClaimStatus.Active);

        if (currentClaim is not null)
        {
            if (currentClaim.ExpiresAtUtc > now)
            {
                if (currentClaim.ReviewerId == reviewerId)
                {
                    var remainingTtl = (int)Math.Max(0, (currentClaim.ExpiresAtUtc - now).TotalSeconds);
                    return new ClaimCaseResponseDto(
                        currentClaim.Id,
                        vCase.Id,
                        currentClaim.ReviewerId,
                        currentClaim.ReviewerName,
                        currentClaim.ClaimedAtUtc,
                        currentClaim.ExpiresAtUtc,
                        remainingTtl,
                        currentClaim.Status);
                }

                throw new InvalidOperationException(
                    $"Case is already claimed by reviewer '{currentClaim.ReviewerName}' until {currentClaim.ExpiresAtUtc:O}.");
            }
            else
            {
                currentClaim.Status = VerificationClaimStatus.Expired;
                currentClaim.ConcurrencyVersion++;
            }
        }

        var expiresAt = now.AddMinutes(30);
        var newClaim = new VerificationClaim
        {
            Id = Guid.NewGuid(),
            CaseId = vCase.Id,
            ReviewerId = reviewerId,
            ReviewerName = reviewerName,
            ClaimedAtUtc = now,
            ExpiresAtUtc = expiresAt,
            Status = VerificationClaimStatus.Active,
            ExtensionCount = 0,
            ConcurrencyVersion = 1
        };

        _dbContext.VerificationClaims.Add(newClaim);
        vCase.Claims.Add(newClaim);
        vCase.ActiveClaimId = newClaim.Id;
        vCase.Status = VerificationCaseStatus.Claimed;
        vCase.ConcurrencyVersion++;

        _dbContext.AdminAuditLogs.Add(new AdminAuditLog
        {
            Id = Guid.NewGuid(),
            PerformedByUserId = reviewerId,
            PerformedByRole = "VerificationReviewer",
            Action = "VerificationCaseClaimed",
            TargetType = "VerificationCase",
            TargetId = vCase.Id.ToString(),
            Details = $"Case claimed by {reviewerName} until {expiresAt:O}",
            IpAddress = "internal",
            Severity = AdminAuditSeverity.Info,
            TimestampUtc = now
        });

        await _dbContext.SaveChangesAsync(cancellationToken);

        _logger.LogInformation("Reviewer {ReviewerName} ({ReviewerId}) claimed case {CaseId} until {ExpiresAtUtc}",
            reviewerName, reviewerId, vCase.Id, expiresAt);

        return new ClaimCaseResponseDto(
            newClaim.Id,
            vCase.Id,
            newClaim.ReviewerId,
            newClaim.ReviewerName,
            newClaim.ClaimedAtUtc,
            newClaim.ExpiresAtUtc,
            1800,
            newClaim.Status);
    }

    public async Task<RenewClaimResponseDto> RenewClaimAsync(
        Guid caseId,
        Guid claimId,
        Guid reviewerId,
        CancellationToken cancellationToken = default)
    {
        var now = DateTimeOffset.UtcNow;

        var vCase = await _dbContext.VerificationCases
            .FirstOrDefaultAsync(c => c.Id == caseId, cancellationToken);

        if (vCase is null)
        {
            throw new KeyNotFoundException($"Verification case {caseId} not found.");
        }

        var claim = await _dbContext.VerificationClaims
            .FirstOrDefaultAsync(c => c.Id == claimId && c.CaseId == caseId, cancellationToken);

        if (claim is null)
        {
            throw new KeyNotFoundException($"Claim {claimId} not found for case {caseId}.");
        }

        if (claim.ReviewerId != reviewerId)
        {
            throw new UnauthorizedAccessException("Cannot renew a claim belonging to another reviewer.");
        }

        if (claim.Status != VerificationClaimStatus.Active || claim.ExpiresAtUtc <= now)
        {
            throw new InvalidOperationException("Claim is not active or has already expired.");
        }

        claim.ExpiresAtUtc = now.AddMinutes(30);
        claim.ExtensionCount++;
        claim.ConcurrencyVersion++;

        _dbContext.AdminAuditLogs.Add(new AdminAuditLog
        {
            Id = Guid.NewGuid(),
            PerformedByUserId = reviewerId,
            PerformedByRole = "VerificationReviewer",
            Action = "VerificationClaimRenewed",
            TargetType = "VerificationClaim",
            TargetId = claim.Id.ToString(),
            Details = $"Claim renewed for case {caseId}. Extension count: {claim.ExtensionCount}. New expiry: {claim.ExpiresAtUtc:O}",
            IpAddress = "internal",
            Severity = AdminAuditSeverity.Info,
            TimestampUtc = now
        });

        await _dbContext.SaveChangesAsync(cancellationToken);

        var remainingTtl = (int)Math.Max(0, (claim.ExpiresAtUtc - now).TotalSeconds);

        return new RenewClaimResponseDto(
            claim.Id,
            vCase.Id,
            claim.ExpiresAtUtc,
            remainingTtl,
            claim.ExtensionCount);
    }

    public async Task<ReleaseClaimResponseDto> ReleaseClaimAsync(
        Guid caseId,
        Guid claimId,
        Guid reviewerId,
        string? reason,
        CancellationToken cancellationToken = default)
    {
        var now = DateTimeOffset.UtcNow;

        var vCase = await _dbContext.VerificationCases
            .FirstOrDefaultAsync(c => c.Id == caseId, cancellationToken);

        if (vCase is null)
        {
            throw new KeyNotFoundException($"Verification case {caseId} not found.");
        }

        var claim = await _dbContext.VerificationClaims
            .FirstOrDefaultAsync(c => c.Id == claimId && c.CaseId == caseId, cancellationToken);

        if (claim is null)
        {
            throw new KeyNotFoundException($"Claim {claimId} not found for case {caseId}.");
        }

        if (claim.ReviewerId != reviewerId)
        {
            throw new UnauthorizedAccessException("Cannot release a claim belonging to another reviewer.");
        }

        claim.Status = VerificationClaimStatus.Released;
        claim.ReleasedAtUtc = now;
        claim.ReleaseReason = reason;
        claim.ConcurrencyVersion++;

        if (vCase.ActiveClaimId == claim.Id)
        {
            vCase.ActiveClaimId = null;
            vCase.Status = vCase.ReopenCount > 0 ? VerificationCaseStatus.Reopened : VerificationCaseStatus.Open;
            vCase.ConcurrencyVersion++;
        }

        _dbContext.AdminAuditLogs.Add(new AdminAuditLog
        {
            Id = Guid.NewGuid(),
            PerformedByUserId = reviewerId,
            PerformedByRole = "VerificationReviewer",
            Action = "VerificationClaimReleased",
            TargetType = "VerificationClaim",
            TargetId = claim.Id.ToString(),
            Details = $"Claim manually released for case {caseId}. Reason: {reason ?? "None"}",
            IpAddress = "internal",
            Severity = AdminAuditSeverity.Info,
            TimestampUtc = now
        });

        await _dbContext.SaveChangesAsync(cancellationToken);

        return new ReleaseClaimResponseDto(
            claim.Id,
            vCase.Id,
            now,
            vCase.Status);
    }
}

