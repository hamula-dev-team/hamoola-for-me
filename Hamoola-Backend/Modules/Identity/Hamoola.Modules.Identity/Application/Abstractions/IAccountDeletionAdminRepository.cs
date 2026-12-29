using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.Identity.Application.Abstractions;

public sealed record AdminDeletionRequestItemDto(
    Guid RequestId,
    Guid UserId,
    string CustomerCode,
    string FullName,
    string CountryCode,
    string PhoneNumber,
    string? PortalCode,
    string? UserReason,
    string Status,
    DateTimeOffset RequestedAtUtc,
    Guid? ReviewedByStaffId,
    string? AdminReason,
    DateTimeOffset? ReviewedAtUtc,
    string RowVersion);

public sealed record AdminDeletionRequestsPageDto(
    IReadOnlyList<AdminDeletionRequestItemDto> Items,
    int Page,
    int PageSize,
    int TotalCount,
    int PendingCount,
    int HistoryCount);

/// <summary>ISP-segregated repository for AdminWeb account deletion request queue and review actions.</summary>
public interface IAccountDeletionAdminRepository
{
    Task<AdminDeletionRequestsPageDto> ListDeletionRequestsAsync(
        string? search,
        string? status,
        int page,
        int pageSize,
        CancellationToken cancellationToken);

    Task<Result> RejectDeletionRequestAsync(
        Guid requestId,
        Guid staffId,
        uint expectedRowVersion,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);

    Task<Result> ApproveDeletionRequestAsync(
        Guid requestId,
        Guid staffId,
        uint expectedRowVersion,
        string? note,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);
}
