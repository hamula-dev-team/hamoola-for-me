using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Hamoola.Administration.Infrastructure.Services;

public sealed class VerificationCaseIngestionService : IVerificationCaseIngestionService
{
    private readonly AdministrationDbContext _dbContext;
    private readonly ILogger<VerificationCaseIngestionService> _logger;

    public VerificationCaseIngestionService(
        AdministrationDbContext dbContext,
        ILogger<VerificationCaseIngestionService> logger)
    {
        _dbContext = dbContext;
        _logger = logger;
    }

    public async Task<VerificationCaseIngestionResult> IngestCaseAsync(
        VerificationCaseIngestionRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request.VerificationRequestId == Guid.Empty)
        {
            return new VerificationCaseIngestionResult(false, null, "Invalid VerificationRequestId.");
        }

        var existing = await _dbContext.VerificationCases
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.VerificationRequestId == request.VerificationRequestId, cancellationToken);

        if (existing is not null)
        {
            _logger.LogInformation("VerificationCase already exists for request {RequestId}, returning existing case {CaseId}",
                request.VerificationRequestId, existing.Id);
            return new VerificationCaseIngestionResult(true, existing.Id, null);
        }

        if (!request.DraftSubjectType.HasValue || !Enum.IsDefined(request.DraftSubjectType.Value))
        {
            return new VerificationCaseIngestionResult(
                false,
                null,
                request.DraftSubjectType.HasValue
                    ? $"Invalid DraftSubjectType '{request.DraftSubjectType.Value}'."
                    : "DraftSubjectType is required for new verification case ingestion.");
        }

        var vCase = new VerificationCase
        {
            Id = Guid.NewGuid(),
            VerificationRequestId = request.VerificationRequestId,
            UserId = request.UserId,
            UserProfileId = request.UserProfileId,
            SnapshotId = request.SnapshotId,
            AccountType = request.AccountType,
            DraftSubjectType = request.DraftSubjectType,
            VehicleCombinationId = request.VehicleCombinationId,
            SubmissionNumber = request.SubmissionNumber,
            FullName = request.FullName,
            PhoneNumber = request.PhoneNumber,
            SubmittedAtUtc = request.SubmittedAtUtc,
            Status = request.SubmissionNumber > 1 ? VerificationCaseStatus.Reopened : VerificationCaseStatus.Open,
            ReopenCount = request.SubmissionNumber > 1 ? request.SubmissionNumber - 1 : 0,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };

        _dbContext.VerificationCases.Add(vCase);

        try
        {
            await _dbContext.SaveChangesAsync(cancellationToken);
            _logger.LogInformation("Successfully ingested VerificationCase {CaseId} for request {RequestId}",
                vCase.Id, request.VerificationRequestId);
            return new VerificationCaseIngestionResult(true, vCase.Id, null);
        }
        catch (DbUpdateException ex)
        {
            _logger.LogWarning(ex, "DbUpdateException during case ingestion, checking for concurrent insertion for request {RequestId}",
                request.VerificationRequestId);

            var retryExisting = await _dbContext.VerificationCases
                .AsNoTracking()
                .FirstOrDefaultAsync(c => c.VerificationRequestId == request.VerificationRequestId, cancellationToken);

            if (retryExisting is not null)
            {
                return new VerificationCaseIngestionResult(true, retryExisting.Id, null);
            }

            return new VerificationCaseIngestionResult(false, null, ex.Message);
        }
    }
}

