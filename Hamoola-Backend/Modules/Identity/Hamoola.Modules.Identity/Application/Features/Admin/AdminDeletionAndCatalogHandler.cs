using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;

namespace Hamoola.Modules.Identity.Application.Features.Admin;

/// <summary>Application handler for AdminWeb account deletion review queue and identity catalogs (portals, nationalities, terms).</summary>
public sealed class AdminDeletionAndCatalogHandler
{
    private readonly IAccountDeletionAdminRepository _deletionAdminRepo;
    private readonly IIdentityCatalogAdminRepository _catalogAdminRepo;
    private readonly IStaffAuditWriter _auditWriter;
    private readonly TimeProvider _timeProvider;

    public AdminDeletionAndCatalogHandler(
        IAccountDeletionAdminRepository deletionAdminRepo,
        IIdentityCatalogAdminRepository catalogAdminRepo,
        IStaffAuditWriter auditWriter,
        TimeProvider timeProvider)
    {
        _deletionAdminRepo = deletionAdminRepo;
        _catalogAdminRepo = catalogAdminRepo;
        _auditWriter = auditWriter;
        _timeProvider = timeProvider;
    }

    public async Task<Result<AdminDeletionRequestsPageDto>> ListDeletionRequestsAsync(
        string? search,
        string? status,
        int page,
        int pageSize,
        CancellationToken ct)
    {
        var (safePage, safeSize) = NormalizePaging(page, pageSize);
        var result = await _deletionAdminRepo.ListDeletionRequestsAsync(search, status, safePage, safeSize, ct);
        return Result<AdminDeletionRequestsPageDto>.Success(result);
    }

    public async Task<Result> RejectDeletionRequestAsync(
        Guid staffId,
        Guid requestId,
        string? rowVersion,
        string? reason,
        CancellationToken ct)
    {
        var trimmedReason = reason?.Trim() ?? string.Empty;
        if (trimmedReason.Length < 5)
            return Result.Failure(DomainError.Validation(IdentityErrors.AdminUsersReasonRequired));

        if (!RowVersionToken.TryParse(rowVersion, out var expectedRowVersion))
            return Result.Failure(DomainError.Conflict("Common.Concurrency.InvalidToken"));

        var result = await _deletionAdminRepo.RejectDeletionRequestAsync(
            requestId,
            staffId,
            expectedRowVersion,
            trimmedReason,
            _timeProvider.GetUtcNow(),
            ct);

        if (result.IsFailure)
            return result;

        await _auditWriter.WriteAsync(
            new StaffAuditEntry(staffId, "IDENTITY_DELETION_REJECTED", "identity", "account_deletion_requests", requestId, "identity.deletion.manage", trimmedReason),
            ct);
        return Result.Success();
    }

    public async Task<Result> ApproveDeletionRequestAsync(
        Guid staffId,
        Guid requestId,
        string? rowVersion,
        string? note,
        CancellationToken ct)
    {
        if (!RowVersionToken.TryParse(rowVersion, out var expectedRowVersion))
            return Result.Failure(DomainError.Conflict("Common.Concurrency.InvalidToken"));

        var trimmedNote = string.IsNullOrWhiteSpace(note) ? null : note.Trim();
        var result = await _deletionAdminRepo.ApproveDeletionRequestAsync(
            requestId,
            staffId,
            expectedRowVersion,
            trimmedNote,
            _timeProvider.GetUtcNow(),
            ct);

        if (result.IsFailure)
            return result;

        await _auditWriter.WriteAsync(
            new StaffAuditEntry(staffId, "IDENTITY_DELETION_APPROVED", "identity", "account_deletion_requests", requestId, "identity.deletion.manage", trimmedNote ?? "Account deletion approved and anonymized"),
            ct);
        return Result.Success();
    }

    public async Task<Result<IReadOnlyList<AdminPortalCatalogItemDto>>> ListPortalsAsync(CancellationToken ct)
    {
        var portals = await _catalogAdminRepo.ListPortalsAsync(ct);
        return Result<IReadOnlyList<AdminPortalCatalogItemDto>>.Success(portals);
    }

    public async Task<Result> TogglePortalAsync(
        Guid staffId,
        string portalCode,
        string? rowVersion,
        CancellationToken ct)
    {
        if (!RowVersionToken.TryParse(rowVersion, out var expectedRowVersion))
            return Result.Failure(DomainError.Conflict("Common.Concurrency.InvalidToken"));

        var result = await _catalogAdminRepo.TogglePortalAsync(portalCode, expectedRowVersion, ct);
        if (result.IsFailure)
            return result;

        await _auditWriter.WriteAsync(
            new StaffAuditEntry(staffId, "IDENTITY_PORTAL_TOGGLED", "identity", "portals", null, "identity.portals.manage", $"Toggled portal {portalCode}"),
            ct);
        return Result.Success();
    }

    public async Task<Result<AdminPagedResult<AdminNationalityCatalogItemDto>>> ListNationalitiesAsync(
        int page,
        int pageSize,
        CancellationToken ct)
    {
        var (safePage, safeSize) = NormalizePaging(page, pageSize);
        var result = await _catalogAdminRepo.ListNationalitiesAsync(safePage, safeSize, ct);
        return Result<AdminPagedResult<AdminNationalityCatalogItemDto>>.Success(result);
    }

    public async Task<Result<string>> CreateNationalityAsync(
        Guid staffId,
        string? code,
        string? nameAr,
        string? nameEn,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(nameAr) || string.IsNullOrWhiteSpace(nameEn))
            return Result.Failure<string>(DomainError.Validation("Common.ValidationFailed"));

        var result = await _catalogAdminRepo.CreateNationalityAsync(code, nameAr, nameEn, ct);
        if (result.IsFailure)
            return result;

        await _auditWriter.WriteAsync(
            new StaffAuditEntry(staffId, "IDENTITY_NATIONALITY_CREATED", "identity", "arab_nationalities", null, "identity.catalogs.manage", $"Created nationality {result.Value}"),
            ct);
        return result;
    }

    public async Task<Result> UpdateNationalityAsync(
        Guid staffId,
        string code,
        string? rowVersion,
        string? nameAr,
        string? nameEn,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(nameAr) || string.IsNullOrWhiteSpace(nameEn))
            return Result.Failure(DomainError.Validation("Common.ValidationFailed"));

        if (!RowVersionToken.TryParse(rowVersion, out var expectedRowVersion))
            return Result.Failure(DomainError.Conflict("Common.Concurrency.InvalidToken"));

        var result = await _catalogAdminRepo.UpdateNationalityAsync(code, expectedRowVersion, nameAr, nameEn, ct);
        if (result.IsFailure)
            return result;

        await _auditWriter.WriteAsync(
            new StaffAuditEntry(staffId, "IDENTITY_NATIONALITY_UPDATED", "identity", "arab_nationalities", null, "identity.catalogs.manage", $"Updated nationality {code.Trim().ToUpperInvariant()}"),
            ct);
        return Result.Success();
    }

    public async Task<Result> ToggleNationalityAsync(
        Guid staffId,
        string code,
        string? rowVersion,
        CancellationToken ct)
    {
        if (!RowVersionToken.TryParse(rowVersion, out var expectedRowVersion))
            return Result.Failure(DomainError.Conflict("Common.Concurrency.InvalidToken"));

        var result = await _catalogAdminRepo.ToggleNationalityAsync(code, expectedRowVersion, ct);
        if (result.IsFailure)
            return result;

        await _auditWriter.WriteAsync(
            new StaffAuditEntry(staffId, "IDENTITY_NATIONALITY_TOGGLED", "identity", "arab_nationalities", null, "identity.catalogs.manage", $"Toggled nationality {code.Trim().ToUpperInvariant()}"),
            ct);
        return Result.Success();
    }

    public async Task<Result<AdminPagedResult<AdminTermsVersionItemDto>>> ListTermsAsync(
        string? targetRole,
        int page,
        int pageSize,
        CancellationToken ct)
    {
        var (safePage, safeSize) = NormalizePaging(page, pageSize);
        var result = await _catalogAdminRepo.ListTermsAsync(targetRole, safePage, safeSize, ct);
        return Result<AdminPagedResult<AdminTermsVersionItemDto>>.Success(result);
    }

    public async Task<Result<Guid>> PublishTermsAsync(
        Guid staffId,
        string? targetRole,
        string? versionCode,
        string? titleAr,
        string? titleEn,
        string? contentAr,
        string? contentEn,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(targetRole) ||
            string.IsNullOrWhiteSpace(versionCode) ||
            string.IsNullOrWhiteSpace(titleAr) ||
            string.IsNullOrWhiteSpace(titleEn) ||
            string.IsNullOrWhiteSpace(contentAr) ||
            string.IsNullOrWhiteSpace(contentEn))
        {
            return Result.Failure<Guid>(DomainError.Validation("Common.ValidationFailed"));
        }

        var result = await _catalogAdminRepo.PublishTermsAsync(
            targetRole,
            versionCode,
            titleAr,
            titleEn,
            contentAr,
            contentEn,
            staffId,
            _timeProvider.GetUtcNow(),
            ct);

        if (result.IsFailure)
            return result;

        await _auditWriter.WriteAsync(
            new StaffAuditEntry(staffId, "IDENTITY_TERMS_PUBLISHED", "identity", "terms_versions", result.Value, "identity.terms.manage", $"Published terms {versionCode.Trim()} for {targetRole.Trim().ToUpperInvariant()}"),
            ct);
        return result;
    }

    private static (int Page, int PageSize) NormalizePaging(int page, int pageSize)
        => (page < 1 ? 1 : page, pageSize < 1 ? 20 : Math.Min(pageSize, 100));
}
