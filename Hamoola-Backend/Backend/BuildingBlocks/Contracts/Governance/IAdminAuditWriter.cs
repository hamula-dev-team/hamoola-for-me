using System.Data.Common;

namespace Hamoola.BuildingBlocks.Contracts.Governance;

public enum AdminAuditWriteSeverity
{
    Info = 0,
    Warning = 1,
    Security = 2,
    Critical = 3
}

/// <summary>
/// Cross-module payload for persisting permanent administrative audit entries inside PostgreSQL.
/// </summary>
public sealed record AdminAuditWriteRequest(
    Guid PerformedByUserId,
    string PerformedByRole,
    string Action,
    string TargetType,
    string? TargetId,
    string? Details,
    string? MetadataJson,
    string IpAddress,
    AdminAuditWriteSeverity Severity,
    DateTimeOffset TimestampUtc,
    DbTransaction? SharedTransaction = null,
    string? CorrelationId = null);

public sealed record AccountSuspensionDetails(
    Guid UserId,
    string Reason,
    DateTimeOffset SuspendedAtUtc,
    string? CorrelationId = null);

/// <summary>
/// Shared contract enabling cross-module durable audit persistence without circular DbContext dependencies.
/// </summary>
public interface IAdminAuditWriter
{
    Task WriteAsync(AdminAuditWriteRequest request, CancellationToken cancellationToken = default);
}

/// <summary>
/// Read-only cross-module contract for retrieving account suspension reason metadata from permanent audit storage.
/// </summary>
public interface IAdminAuditGovernanceReader
{
    Task<AccountSuspensionDetails?> GetLatestSuspensionAsync(Guid userId, CancellationToken cancellationToken = default);
}

