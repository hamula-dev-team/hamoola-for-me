using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.BuildingBlocks.Responses;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Administration.Infrastructure.Services;

public sealed class VerificationQueueService : IVerificationQueueService
{
    private readonly AdministrationDbContext _dbContext;

    public VerificationQueueService(AdministrationDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<PagedResult<VerificationQueueItemDto>> GetQueueAsync(
        VerificationQueueFilter filter,
        CancellationToken cancellationToken = default)
    {
        var now = DateTimeOffset.UtcNow;
        var query = _dbContext.VerificationCases
            .AsNoTracking()
            .Include(c => c.Claims)
            .AsQueryable();

        // 1. AccountType filter
        if (!string.IsNullOrWhiteSpace(filter.AccountType))
        {
            query = query.Where(c => c.AccountType.ToLower() == filter.AccountType.Trim().ToLower());
        }

        // 1b. DraftSubjectType filter
        if (filter.DraftSubjectType.HasValue)
        {
            query = query.Where(c => c.DraftSubjectType == filter.DraftSubjectType.Value);
        }

        // 2. Status filter
        if (filter.Status.HasValue)
        {
            query = query.Where(c => c.Status == filter.Status.Value);
        }

        // 3. Submission type filter (Initial vs Resubmission)
        if (filter.IsResubmission.HasValue)
        {
            query = filter.IsResubmission.Value
                ? query.Where(c => c.SubmissionNumber > 1)
                : query.Where(c => c.SubmissionNumber == 1);
        }

        // 4. Search term (FullName, PhoneNumber, UserId)
        if (!string.IsNullOrWhiteSpace(filter.SearchTerm))
        {
            var term = filter.SearchTerm.Trim();
            if (Guid.TryParse(term, out var searchId))
            {
                query = query.Where(c => c.UserId == searchId || c.Id == searchId || c.VerificationRequestId == searchId);
            }
            else
            {
                query = query.Where(c => EF.Functions.ILike(c.FullName, $"%{term}%") || EF.Functions.ILike(c.PhoneNumber, $"%{term}%"));
            }
        }

        // 5. Date range filter
        if (filter.FromDateUtc.HasValue)
        {
            query = query.Where(c => c.SubmittedAtUtc >= filter.FromDateUtc.Value);
        }

        if (filter.ToDateUtc.HasValue)
        {
            query = query.Where(c => c.SubmittedAtUtc <= filter.ToDateUtc.Value);
        }

        var totalCount = await query.CountAsync(cancellationToken);

        // FIFO ordering: SubmittedAtUtc ascending (oldest first)
        var page = Math.Max(1, filter.Page);
        var pageSize = Math.Clamp(filter.PageSize, 1, 100);

        var items = await query
            .OrderBy(c => c.SubmittedAtUtc)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(c => new
            {
                c.Id,
                c.VerificationRequestId,
                c.UserId,
                c.UserProfileId,
                c.SnapshotId,
                c.AccountType,
                c.DraftSubjectType,
                c.SubmissionNumber,
                c.FullName,
                c.PhoneNumber,
                c.Status,
                c.ActiveClaimId,
                c.SubmittedAtUtc,
                c.CreatedAtUtc,
                ActiveClaim = c.Claims
                    .Where(cl => cl.Id == c.ActiveClaimId && cl.Status == VerificationClaimStatus.Active && cl.ExpiresAtUtc > now)
                    .Select(cl => new { cl.ReviewerName, cl.ExpiresAtUtc })
                    .FirstOrDefault()
            })
            .ToListAsync(cancellationToken);

        var dtos = items.Select(item =>
        {
            var hasActiveClaim = item.ActiveClaim is not null;
            return new VerificationQueueItemDto(
                item.Id,
                item.VerificationRequestId,
                item.UserId,
                item.UserProfileId,
                item.SnapshotId,
                item.AccountType,
                item.SubmissionNumber,
                item.FullName,
                item.PhoneNumber,
                item.Status,
                item.ActiveClaimId,
                item.ActiveClaim?.ReviewerName,
                item.ActiveClaim?.ExpiresAtUtc,
                hasActiveClaim,
                item.SubmissionNumber > 1,
                item.SubmittedAtUtc,
                item.CreatedAtUtc,
                item.DraftSubjectType);
        }).ToList();

        var totalPages = (int)Math.Ceiling((double)totalCount / pageSize);
        return new PagedResult<VerificationQueueItemDto>(dtos, page, pageSize, totalCount, totalPages);
    }
}

