using System.Text.Json;
using Hamoola.TransportPartnerManagement.Application.Features.TransportOffices;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.UserManagement.Infrastructure.TransportOffices;

public sealed class TransportLicenseAuthorityService(
    UserManagementDbContext dbContext,
    TimeProvider timeProvider) : ITransportLicenseAuthorityService
{
    public async Task<IReadOnlyList<TransportLicenseAuthorityDto>> GetActiveAuthoritiesAsync(
        string? governorateCode,
        TransportOfficeActivityKind? activityKind,
        CancellationToken cancellationToken = default)
    {
        var active = await dbContext.TransportLicenseIssuingAuthorities
            .AsNoTracking()
            .Where(x => x.Status == IssuingAuthorityStatus.Active)
            .OrderBy(x => x.AuthorityNameAr)
            .ToListAsync(cancellationToken);

        var dtos = active.Select(ToDto).ToList();

        if (!string.IsNullOrWhiteSpace(governorateCode))
        {
            var gov = governorateCode.Trim();
            dtos = dtos
                .Where(d => d.GovernorateCode.Equals("ALL", StringComparison.OrdinalIgnoreCase) ||
                            d.GovernorateCode.Equals(gov, StringComparison.OrdinalIgnoreCase) ||
                            d.AllowedGovernorates.Contains("ALL", StringComparer.OrdinalIgnoreCase) ||
                            d.AllowedGovernorates.Contains(gov, StringComparer.OrdinalIgnoreCase))
                .ToList();
        }

        if (activityKind.HasValue)
        {
            dtos = dtos
                .Where(d => d.AllowedActivityKinds.Contains(activityKind.Value))
                .ToList();
        }

        return dtos;
    }

    public async Task<IReadOnlyList<TransportLicenseAuthorityDto>> GetAllAuthoritiesForAdminAsync(
        CancellationToken cancellationToken = default)
    {
        var items = await dbContext.TransportLicenseIssuingAuthorities
            .AsNoTracking()
            .OrderBy(x => x.AuthorityNameAr)
            .ToListAsync(cancellationToken);

        return items.Select(ToDto).ToList();
    }

    public async Task<TransportLicenseAuthorityResult<TransportLicenseAuthorityDto>> CreateAuthorityAsync(
        Guid adminUserId,
        CreateTransportLicenseAuthorityRequest request,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.Code) ||
            string.IsNullOrWhiteSpace(request.AuthorityNameAr) ||
            string.IsNullOrWhiteSpace(request.AuthorityNameEn) ||
            string.IsNullOrWhiteSpace(request.GovernorateCode))
        {
            return TransportLicenseAuthorityResult<TransportLicenseAuthorityDto>.Fail(
                400, "INVALID_AUTHORITY_FIELDS", "Code, Arabic/English names, and GovernorateCode are required.");
        }

        if (string.IsNullOrWhiteSpace(request.LegalBasisReference))
        {
            return TransportLicenseAuthorityResult<TransportLicenseAuthorityDto>.Fail(
                400, "LEGAL_BASIS_REFERENCE_REQUIRED", "LegalBasisReference is mandatory when registering an issuing authority.");
        }

        if (request.AllowedActivityKinds is null || request.AllowedActivityKinds.Count == 0)
        {
            return TransportLicenseAuthorityResult<TransportLicenseAuthorityDto>.Fail(
                400, "ALLOWED_ACTIVITIES_REQUIRED", "At least one allowed activity kind must be specified.");
        }

        var normalizedCode = request.Code.Trim().ToUpperInvariant();
        var exists = await dbContext.TransportLicenseIssuingAuthorities
            .AnyAsync(x => x.Code == normalizedCode, cancellationToken);
        if (exists)
        {
            return TransportLicenseAuthorityResult<TransportLicenseAuthorityDto>.Fail(
                409, "AUTHORITY_CODE_EXISTS", $"Issuing authority code '{normalizedCode}' already exists.");
        }

        var now = timeProvider.GetUtcNow();
        var allowedGovs = (request.AllowedGovernorates ?? [])
            .Where(g => !string.IsNullOrWhiteSpace(g))
            .Select(g => g.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

        if (allowedGovs.Length == 0)
        {
            allowedGovs = [request.GovernorateCode.Trim()];
        }

        var allowedKinds = request.AllowedActivityKinds.Distinct().Select(k => k.ToString()).ToArray();

        var entity = new TransportLicenseIssuingAuthority
        {
            Id = Guid.NewGuid(),
            Code = normalizedCode,
            AuthorityNameAr = request.AuthorityNameAr.Trim(),
            AuthorityNameEn = request.AuthorityNameEn.Trim(),
            AuthorityType = request.AuthorityType,
            BranchName = string.IsNullOrWhiteSpace(request.BranchName) ? null : request.BranchName.Trim(),
            GovernorateCode = request.GovernorateCode.Trim(),
            GeographicScope = request.GeographicScope,
            AllowedGovernoratesJson = JsonSerializer.Serialize(allowedGovs),
            AllowedActivityKindsJson = JsonSerializer.Serialize(allowedKinds),
            LegalBasisReference = request.LegalBasisReference.Trim(),
            Status = IssuingAuthorityStatus.Active,
            RequiresExtraVerification = request.RequiresExtraVerification,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        var dto = ToDto(entity);
        dbContext.TransportLicenseIssuingAuthorities.Add(entity);
        dbContext.TransportLicenseAuthorityAuditLogs.Add(new TransportLicenseAuthorityAuditLog
        {
            Id = Guid.NewGuid(),
            IssuingAuthorityId = entity.Id,
            ActionType = "Created",
            AdminUserId = adminUserId,
            LegalReason = entity.LegalBasisReference,
            BeforeStateJson = null,
            AfterStateJson = JsonSerializer.Serialize(dto),
            OccurredAtUtc = now
        });

        await dbContext.SaveChangesAsync(cancellationToken);
        return TransportLicenseAuthorityResult<TransportLicenseAuthorityDto>.Ok(dto, 201);
    }

    public async Task<TransportLicenseAuthorityResult<TransportLicenseAuthorityDto>> UpdateAuthorityAsync(
        Guid id,
        Guid adminUserId,
        UpdateTransportLicenseAuthorityRequest request,
        CancellationToken cancellationToken = default)
    {
        var entity = await dbContext.TransportLicenseIssuingAuthorities
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (entity is null)
        {
            return TransportLicenseAuthorityResult<TransportLicenseAuthorityDto>.Fail(
                404, "AUTHORITY_NOT_FOUND", "Issuing authority was not found.");
        }

        if (string.IsNullOrWhiteSpace(request.LegalBasisReference))
        {
            return TransportLicenseAuthorityResult<TransportLicenseAuthorityDto>.Fail(
                400, "LEGAL_BASIS_REFERENCE_REQUIRED", "LegalBasisReference is mandatory.");
        }

        if (string.IsNullOrWhiteSpace(request.ChangeReason))
        {
            return TransportLicenseAuthorityResult<TransportLicenseAuthorityDto>.Fail(
                400, "CHANGE_REASON_REQUIRED", "ChangeReason is mandatory for audit logging.");
        }

        if (request.AllowedActivityKinds is null || request.AllowedActivityKinds.Count == 0)
        {
            return TransportLicenseAuthorityResult<TransportLicenseAuthorityDto>.Fail(
                400, "ALLOWED_ACTIVITIES_REQUIRED", "At least one allowed activity kind must be specified.");
        }

        var beforeJson = JsonSerializer.Serialize(ToDto(entity));
        var now = timeProvider.GetUtcNow();

        var allowedGovs = (request.AllowedGovernorates ?? [])
            .Where(g => !string.IsNullOrWhiteSpace(g))
            .Select(g => g.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();
        if (allowedGovs.Length == 0)
        {
            allowedGovs = [request.GovernorateCode.Trim()];
        }

        var allowedKinds = request.AllowedActivityKinds.Distinct().Select(k => k.ToString()).ToArray();
        var actionType = entity.Status != request.Status
            ? request.Status switch
            {
                IssuingAuthorityStatus.Suspended => "Suspended",
                IssuingAuthorityStatus.Inactive => "Deactivated",
                IssuingAuthorityStatus.Active => "Activated",
                _ => "Updated"
            }
            : "Updated";

        entity.AuthorityNameAr = request.AuthorityNameAr.Trim();
        entity.AuthorityNameEn = request.AuthorityNameEn.Trim();
        entity.AuthorityType = request.AuthorityType;
        entity.BranchName = string.IsNullOrWhiteSpace(request.BranchName) ? null : request.BranchName.Trim();
        entity.GovernorateCode = request.GovernorateCode.Trim();
        entity.GeographicScope = request.GeographicScope;
        entity.AllowedGovernoratesJson = JsonSerializer.Serialize(allowedGovs);
        entity.AllowedActivityKindsJson = JsonSerializer.Serialize(allowedKinds);
        entity.LegalBasisReference = request.LegalBasisReference.Trim();
        entity.Status = request.Status;
        entity.RequiresExtraVerification = request.RequiresExtraVerification;
        entity.UpdatedAtUtc = now;

        var afterDto = ToDto(entity);
        dbContext.TransportLicenseAuthorityAuditLogs.Add(new TransportLicenseAuthorityAuditLog
        {
            Id = Guid.NewGuid(),
            IssuingAuthorityId = entity.Id,
            ActionType = actionType,
            AdminUserId = adminUserId,
            LegalReason = request.ChangeReason.Trim(),
            BeforeStateJson = beforeJson,
            AfterStateJson = JsonSerializer.Serialize(afterDto),
            OccurredAtUtc = now
        });

        await dbContext.SaveChangesAsync(cancellationToken);
        return TransportLicenseAuthorityResult<TransportLicenseAuthorityDto>.Ok(afterDto);
    }

    internal static TransportLicenseAuthorityDto ToDto(TransportLicenseIssuingAuthority entity)
    {
        var govs = DeserializeList<string>(entity.AllowedGovernoratesJson);
        var kindStrings = DeserializeList<string>(entity.AllowedActivityKindsJson);
        var kinds = new List<TransportOfficeActivityKind>();
        foreach (var k in kindStrings)
        {
            if (Enum.TryParse<TransportOfficeActivityKind>(k, true, out var parsed))
            {
                kinds.Add(parsed);
            }
        }

        return new TransportLicenseAuthorityDto(
            entity.Id,
            entity.Code,
            entity.AuthorityNameAr,
            entity.AuthorityNameEn,
            entity.AuthorityType,
            entity.BranchName,
            entity.GovernorateCode,
            entity.GeographicScope,
            govs,
            kinds,
            entity.LegalBasisReference,
            entity.Status,
            entity.RequiresExtraVerification,
            entity.UpdatedAtUtc);
    }

    private static IReadOnlyList<T> DeserializeList<T>(string json)
    {
        try
        {
            return JsonSerializer.Deserialize<List<T>>(json) ?? [];
        }
        catch
        {
            return [];
        }
    }
}

