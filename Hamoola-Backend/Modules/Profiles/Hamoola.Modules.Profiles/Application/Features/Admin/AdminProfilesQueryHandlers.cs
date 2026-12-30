using System.Globalization;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Profiles.Application.Abstractions;
using Hamoola.Modules.Profiles.Domain;

namespace Hamoola.Modules.Profiles.Application.Features.Admin;

internal static class AdminProfilesEnrichmentHelper
{
    public const string ExpiryAlertDaysSettingKey = "verification.expiry_alert_days";

    public static async Task<int> GetAlertDaysAsync(
        ISystemSettingsReader settingsReader,
        CancellationToken cancellationToken)
    {
        var rawDays = await settingsReader.GetInt32Async(
            ExpiryAlertDaysSettingKey,
            ExpiryRadarCalculator.DefaultAlertDays,
            cancellationToken);
        return ExpiryRadarCalculator.NormalizeAlertDays(rawDays);
    }

    public static string? NormalizeExpiryFilter(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return null;
        }

        var normalized = raw.Trim().ToUpperInvariant();
        return normalized is ExpiryRadarCalculator.Valid
            or ExpiryRadarCalculator.ExpiringSoon
            or ExpiryRadarCalculator.Expired
            ? normalized
            : null;
    }

    public static string? NormalizeStatusFilter(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return null;
        }

        var normalized = raw.Trim().ToUpperInvariant();
        return normalized is "ACTIVE" or "SUSPENDED" or "REVOKED" ? normalized : null;
    }

    public static string? NormalizeShipperTypeFilter(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return null;
        }

        var normalized = raw.Trim().ToUpperInvariant();
        return normalized is "INDIVIDUAL" or "BUSINESS" ? normalized : null;
    }

    public static string? NormalizeCategoryFilter(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return null;
        }

        return raw.Trim().ToUpperInvariant() switch
        {
            "SHIPPER" or "SHIPPERS" => "SHIPPERS",
            "DRIVER" or "DRIVERS" => "DRIVERS",
            "PARTNER" or "PARTNERS" => "PARTNERS",
            _ => null
        };
    }

    public static async Task<(
        IReadOnlyDictionary<Guid, IdentityUserSummary> Users,
        IReadOnlyDictionary<Guid, StaffDisplaySummary> Staff)> LoadLookupsAsync(
        IReadOnlyCollection<Guid> userIds,
        IReadOnlyCollection<Guid> staffIds,
        IIdentityReader identityReader,
        IStaffSummaryReader staffSummaryReader,
        CancellationToken cancellationToken)
    {
        var distinctUsers = userIds.Where(id => id != Guid.Empty).Distinct().ToArray();
        var distinctStaff = staffIds.Where(id => id != Guid.Empty).Distinct().ToArray();

        var users = distinctUsers.Length > 0
            ? await identityReader.GetUserSummariesByIdsAsync(distinctUsers, cancellationToken)
            : new Dictionary<Guid, IdentityUserSummary>();

        var staff = distinctStaff.Length > 0
            ? await staffSummaryReader.GetStaffDisplaySummariesByIdsAsync(distinctStaff, cancellationToken)
            : new Dictionary<Guid, StaffDisplaySummary>();

        return (users, staff);
    }

    public static string? PickStaffName(StaffDisplaySummary? staff)
    {
        if (staff is null)
        {
            return null;
        }

        var isEnglish = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName
            .Equals("en", StringComparison.OrdinalIgnoreCase);

        return isEnglish
            ? (!string.IsNullOrWhiteSpace(staff.FullNameEn) ? staff.FullNameEn : staff.FullNameAr)
            : (!string.IsNullOrWhiteSpace(staff.FullNameAr) ? staff.FullNameAr : staff.FullNameEn);
    }
}

public sealed class GetAdminProfilesSummaryHandler(
    IProfilesQueries queries,
    ISystemSettingsReader settingsReader)
{
    public async Task<Result<AdminProfilesSummaryDto>> HandleAsync(CancellationToken cancellationToken)
    {
        var alertDays = await AdminProfilesEnrichmentHelper.GetAlertDaysAsync(settingsReader, cancellationToken);
        var todayUtc = DateOnly.FromDateTime(DateTime.UtcNow);
        var summary = await queries.GetAdminSummaryAsync(todayUtc, alertDays, cancellationToken);
        return Result.Success(summary);
    }
}

public sealed class ListUnifiedDirectoryForAdminHandler(
    IProfilesQueries queries,
    IIdentityReader identityReader,
    ISystemSettingsReader settingsReader)
{
    public async Task<Result<PagedProfilesResponseDto<AdminUnifiedProfileItemDto>>> HandleAsync(
        int? page,
        int? pageSize,
        string? search,
        string? category,
        string? status,
        string? expiryStatus,
        CancellationToken cancellationToken)
    {
        var normalizedPage = page is null or < 1 ? 1 : page.Value;
        var normalizedPageSize = Math.Clamp(pageSize ?? 18, 1, 100);
        var filter = new AdminUnifiedDirectoryFilter(
            normalizedPage,
            normalizedPageSize,
            string.IsNullOrWhiteSpace(search) ? null : search.Trim(),
            AdminProfilesEnrichmentHelper.NormalizeCategoryFilter(category),
            AdminProfilesEnrichmentHelper.NormalizeStatusFilter(status),
            AdminProfilesEnrichmentHelper.NormalizeExpiryFilter(expiryStatus));

        var alertDays = await AdminProfilesEnrichmentHelper.GetAlertDaysAsync(settingsReader, cancellationToken);
        var todayUtc = DateOnly.FromDateTime(DateTime.UtcNow);
        var paged = await queries.ListUnifiedDirectoryPagedAsync(filter, todayUtc, alertDays, cancellationToken);

        if (paged.Items.Count == 0)
        {
            return Result.Success(paged);
        }

        var missingUserIds = paged.Items
            .Where(x => x.UserId != Guid.Empty && (
                string.IsNullOrWhiteSpace(x.Phone)
                || string.IsNullOrWhiteSpace(x.CustomerCode)
                || string.IsNullOrWhiteSpace(x.CountryCode)))
            .Select(x => x.UserId)
            .Distinct()
            .ToArray();

        if (missingUserIds.Length == 0)
        {
            return Result.Success(paged);
        }

        var users = await identityReader.GetUserSummariesByIdsAsync(missingUserIds, cancellationToken);
        var enriched = paged.Items.Select(item =>
        {
            if (!users.TryGetValue(item.UserId, out var user))
            {
                return item;
            }

            return item with
            {
                Phone = string.IsNullOrWhiteSpace(item.Phone) ? user.PhoneNumber : item.Phone,
                CustomerCode = string.IsNullOrWhiteSpace(item.CustomerCode) ? user.CustomerCode : item.CustomerCode,
                CountryCode = string.IsNullOrWhiteSpace(item.CountryCode) ? user.CountryCode : item.CountryCode
            };
        }).ToList();

        return Result.Success(new PagedProfilesResponseDto<AdminUnifiedProfileItemDto>(enriched, paged.Pagination));
    }
}

public sealed class ListShippersForAdminHandler(
    IProfilesQueries queries,
    IIdentityReader identityReader,
    IStaffSummaryReader staffSummaryReader,
    ISystemSettingsReader settingsReader)
{
    public async Task<Result<PagedProfilesResponseDto<AdminShipperListItemDto>>> HandleAsync(
        int? page,
        int? pageSize,
        string? search,
        string? status,
        string? expiryStatus,
        string? shipperType,
        CancellationToken cancellationToken)
    {
        var (normalizedPage, normalizedPageSize) = PaginationMeta.Normalize(page, pageSize);
        var filter = new AdminShippersListFilter(
            normalizedPage,
            normalizedPageSize,
            string.IsNullOrWhiteSpace(search) ? null : search.Trim(),
            AdminProfilesEnrichmentHelper.NormalizeStatusFilter(status),
            AdminProfilesEnrichmentHelper.NormalizeExpiryFilter(expiryStatus),
            AdminProfilesEnrichmentHelper.NormalizeShipperTypeFilter(shipperType));

        var alertDays = await AdminProfilesEnrichmentHelper.GetAlertDaysAsync(settingsReader, cancellationToken);
        var todayUtc = DateOnly.FromDateTime(DateTime.UtcNow);
        var paged = await queries.ListShippersPagedAsync(filter, todayUtc, alertDays, cancellationToken);

        if (paged.Items.Count == 0)
        {
            return Result.Success(paged);
        }

        var (users, staff) = await AdminProfilesEnrichmentHelper.LoadLookupsAsync(
            paged.Items.Select(x => x.UserId).ToArray(),
            paged.Items.Select(x => x.ApprovedByStaffId).ToArray(),
            identityReader,
            staffSummaryReader,
            cancellationToken);

        var enriched = paged.Items.Select(item =>
        {
            users.TryGetValue(item.UserId, out var user);
            staff.TryGetValue(item.ApprovedByStaffId, out var staffSummary);
            return item with
            {
                CustomerCode = item.CustomerCode ?? user?.CustomerCode,
                CountryCode = item.CountryCode ?? user?.CountryCode,
                PhoneNumber = item.PhoneNumber ?? user?.PhoneNumber,
                ApprovedByStaffCode = staffSummary?.EmployeeCode ?? item.ApprovedByStaffCode,
                ApprovedByStaffName = AdminProfilesEnrichmentHelper.PickStaffName(staffSummary)
            };
        }).ToList();

        return Result.Success(new PagedProfilesResponseDto<AdminShipperListItemDto>(enriched, paged.Pagination));
    }
}

public sealed class GetShipperDetailForAdminHandler(
    IProfilesQueries queries,
    IIdentityReader identityReader,
    IStaffSummaryReader staffSummaryReader,
    ISystemSettingsReader settingsReader)
{
    public async Task<Result<AdminShipperListItemDto>> HandleAsync(
        Guid shipperId,
        CancellationToken cancellationToken)
    {
        if (shipperId == Guid.Empty)
        {
            return Result.Failure<AdminShipperListItemDto>(DomainError.NotFound(ProfilesErrors.ShipperNotFound));
        }

        var alertDays = await AdminProfilesEnrichmentHelper.GetAlertDaysAsync(settingsReader, cancellationToken);
        var todayUtc = DateOnly.FromDateTime(DateTime.UtcNow);
        var item = await queries.GetShipperByIdAsync(shipperId, todayUtc, alertDays, cancellationToken);
        if (item is null)
        {
            return Result.Failure<AdminShipperListItemDto>(DomainError.NotFound(ProfilesErrors.ShipperNotFound));
        }

        var (users, staff) = await AdminProfilesEnrichmentHelper.LoadLookupsAsync(
            [item.UserId],
            [item.ApprovedByStaffId],
            identityReader,
            staffSummaryReader,
            cancellationToken);

        users.TryGetValue(item.UserId, out var user);
        staff.TryGetValue(item.ApprovedByStaffId, out var staffSummary);

        return Result.Success(item with
        {
            CustomerCode = item.CustomerCode ?? user?.CustomerCode,
            CountryCode = item.CountryCode ?? user?.CountryCode,
            PhoneNumber = item.PhoneNumber ?? user?.PhoneNumber,
            ApprovedByStaffCode = staffSummary?.EmployeeCode ?? item.ApprovedByStaffCode,
            ApprovedByStaffName = AdminProfilesEnrichmentHelper.PickStaffName(staffSummary)
        });
    }
}

public sealed class ListDriversForAdminHandler(
    IProfilesQueries queries,
    IIdentityReader identityReader,
    IStaffSummaryReader staffSummaryReader,
    ISystemSettingsReader settingsReader)
{
    public async Task<Result<PagedProfilesResponseDto<AdminDriverListItemDto>>> HandleAsync(
        int? page,
        int? pageSize,
        string? search,
        string? status,
        string? expiryStatus,
        string? driverType,
        CancellationToken cancellationToken)
    {
        var (normalizedPage, normalizedPageSize) = PaginationMeta.Normalize(page, pageSize);
        var normalizedDriverType = string.IsNullOrWhiteSpace(driverType)
            ? null
            : driverType.Trim().ToUpperInvariant() is "INDEPENDENT" or "FLEET"
                ? driverType.Trim().ToUpperInvariant()
                : null;

        var filter = new AdminDriversListFilter(
            normalizedPage,
            normalizedPageSize,
            string.IsNullOrWhiteSpace(search) ? null : search.Trim(),
            AdminProfilesEnrichmentHelper.NormalizeStatusFilter(status),
            AdminProfilesEnrichmentHelper.NormalizeExpiryFilter(expiryStatus),
            normalizedDriverType);

        var alertDays = await AdminProfilesEnrichmentHelper.GetAlertDaysAsync(settingsReader, cancellationToken);
        var todayUtc = DateOnly.FromDateTime(DateTime.UtcNow);
        var paged = await queries.ListDriversPagedAsync(filter, todayUtc, alertDays, cancellationToken);

        if (paged.Items.Count == 0)
        {
            return Result.Success(paged);
        }

        var (users, staff) = await AdminProfilesEnrichmentHelper.LoadLookupsAsync(
            paged.Items.Select(x => x.UserId).ToArray(),
            paged.Items.Select(x => x.ApprovedByStaffId).ToArray(),
            identityReader,
            staffSummaryReader,
            cancellationToken);

        var enriched = paged.Items.Select(item =>
        {
            users.TryGetValue(item.UserId, out var user);
            staff.TryGetValue(item.ApprovedByStaffId, out var staffSummary);
            return item with
            {
                CustomerCode = item.CustomerCode ?? user?.CustomerCode,
                CountryCode = item.CountryCode ?? user?.CountryCode,
                PhoneNumber = item.PhoneNumber ?? user?.PhoneNumber,
                ApprovedByStaffCode = staffSummary?.EmployeeCode ?? item.ApprovedByStaffCode,
                ApprovedByStaffName = AdminProfilesEnrichmentHelper.PickStaffName(staffSummary)
            };
        }).ToList();

        return Result.Success(new PagedProfilesResponseDto<AdminDriverListItemDto>(enriched, paged.Pagination));
    }
}

public sealed class GetDriverDetailForAdminHandler(
    IProfilesQueries queries,
    IIdentityReader identityReader,
    IStaffSummaryReader staffSummaryReader,
    ISystemSettingsReader settingsReader)
{
    public async Task<Result<AdminDriverListItemDto>> HandleAsync(
        Guid driverId,
        CancellationToken cancellationToken)
    {
        if (driverId == Guid.Empty)
        {
            return Result.Failure<AdminDriverListItemDto>(DomainError.NotFound(ProfilesErrors.DriverNotFound));
        }

        var alertDays = await AdminProfilesEnrichmentHelper.GetAlertDaysAsync(settingsReader, cancellationToken);
        var todayUtc = DateOnly.FromDateTime(DateTime.UtcNow);
        var item = await queries.GetDriverByIdAsync(driverId, todayUtc, alertDays, cancellationToken);
        if (item is null)
        {
            return Result.Failure<AdminDriverListItemDto>(DomainError.NotFound(ProfilesErrors.DriverNotFound));
        }

        var (users, staff) = await AdminProfilesEnrichmentHelper.LoadLookupsAsync(
            [item.UserId],
            [item.ApprovedByStaffId],
            identityReader,
            staffSummaryReader,
            cancellationToken);

        users.TryGetValue(item.UserId, out var user);
        staff.TryGetValue(item.ApprovedByStaffId, out var staffSummary);

        return Result.Success(item with
        {
            CustomerCode = item.CustomerCode ?? user?.CustomerCode,
            CountryCode = item.CountryCode ?? user?.CountryCode,
            PhoneNumber = item.PhoneNumber ?? user?.PhoneNumber,
            ApprovedByStaffCode = staffSummary?.EmployeeCode ?? item.ApprovedByStaffCode,
            ApprovedByStaffName = AdminProfilesEnrichmentHelper.PickStaffName(staffSummary)
        });
    }
}

public sealed class ListPartnersForAdminHandler(
    IProfilesQueries queries,
    IIdentityReader identityReader,
    IStaffSummaryReader staffSummaryReader,
    ISystemSettingsReader settingsReader)
{
    public async Task<Result<PagedProfilesResponseDto<AdminPartnerListItemDto>>> HandleAsync(
        int? page,
        int? pageSize,
        string? search,
        string? status,
        string? expiryStatus,
        CancellationToken cancellationToken)
    {
        var (normalizedPage, normalizedPageSize) = PaginationMeta.Normalize(page, pageSize);
        var filter = new AdminProfilesListFilter(
            normalizedPage,
            normalizedPageSize,
            string.IsNullOrWhiteSpace(search) ? null : search.Trim(),
            AdminProfilesEnrichmentHelper.NormalizeStatusFilter(status),
            AdminProfilesEnrichmentHelper.NormalizeExpiryFilter(expiryStatus));

        var alertDays = await AdminProfilesEnrichmentHelper.GetAlertDaysAsync(settingsReader, cancellationToken);
        var todayUtc = DateOnly.FromDateTime(DateTime.UtcNow);
        var paged = await queries.ListPartnersPagedAsync(filter, todayUtc, alertDays, cancellationToken);

        if (paged.Items.Count == 0)
        {
            return Result.Success(paged);
        }

        var (users, staff) = await AdminProfilesEnrichmentHelper.LoadLookupsAsync(
            paged.Items.Select(x => x.UserId).ToArray(),
            paged.Items.Select(x => x.ApprovedByStaffId).ToArray(),
            identityReader,
            staffSummaryReader,
            cancellationToken);

        var enriched = paged.Items.Select(item =>
        {
            users.TryGetValue(item.UserId, out var user);
            staff.TryGetValue(item.ApprovedByStaffId, out var staffSummary);
            return item with
            {
                CustomerCode = item.CustomerCode ?? user?.CustomerCode,
                CountryCode = item.CountryCode ?? user?.CountryCode,
                PhoneNumber = item.PhoneNumber ?? user?.PhoneNumber,
                ApprovedByStaffCode = staffSummary?.EmployeeCode ?? item.ApprovedByStaffCode,
                ApprovedByStaffName = AdminProfilesEnrichmentHelper.PickStaffName(staffSummary)
            };
        }).ToList();

        return Result.Success(new PagedProfilesResponseDto<AdminPartnerListItemDto>(enriched, paged.Pagination));
    }
}

public sealed class GetPartnerDetailForAdminHandler(
    IProfilesQueries queries,
    IIdentityReader identityReader,
    IStaffSummaryReader staffSummaryReader,
    ISystemSettingsReader settingsReader)
{
    public async Task<Result<AdminPartnerListItemDto>> HandleAsync(
        Guid partnerId,
        CancellationToken cancellationToken)
    {
        if (partnerId == Guid.Empty)
        {
            return Result.Failure<AdminPartnerListItemDto>(DomainError.NotFound(ProfilesErrors.PartnerNotFound));
        }

        var alertDays = await AdminProfilesEnrichmentHelper.GetAlertDaysAsync(settingsReader, cancellationToken);
        var todayUtc = DateOnly.FromDateTime(DateTime.UtcNow);
        var item = await queries.GetPartnerByIdAsync(partnerId, todayUtc, alertDays, cancellationToken);
        if (item is null)
        {
            return Result.Failure<AdminPartnerListItemDto>(DomainError.NotFound(ProfilesErrors.PartnerNotFound));
        }

        var (users, staff) = await AdminProfilesEnrichmentHelper.LoadLookupsAsync(
            [item.UserId],
            [item.ApprovedByStaffId],
            identityReader,
            staffSummaryReader,
            cancellationToken);

        users.TryGetValue(item.UserId, out var user);
        staff.TryGetValue(item.ApprovedByStaffId, out var staffSummary);

        return Result.Success(item with
        {
            CustomerCode = item.CustomerCode ?? user?.CustomerCode,
            CountryCode = item.CountryCode ?? user?.CountryCode,
            PhoneNumber = item.PhoneNumber ?? user?.PhoneNumber,
            ApprovedByStaffCode = staffSummary?.EmployeeCode ?? item.ApprovedByStaffCode,
            ApprovedByStaffName = AdminProfilesEnrichmentHelper.PickStaffName(staffSummary)
        });
    }
}
