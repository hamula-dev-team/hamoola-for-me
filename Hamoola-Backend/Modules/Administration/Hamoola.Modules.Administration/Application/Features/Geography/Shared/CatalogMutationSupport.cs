using System.Text.Json;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Domain.Catalogs;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Hamoola.Modules.Administration.Application.Features.Geography.Shared;

/// <summary>
/// Shared mutation infrastructure for Administration catalogs: optimistic concurrency (<c>rowVersion</c>),
/// atomic <see cref="CatalogVersion"/> bumps, append-only <see cref="AdminAuditLog"/> entries,
/// and PostgreSQL unique-constraint detection.
/// </summary>
internal sealed class CatalogMutationSupport(
    IAdministrationDbContext db,
    ICurrentActorContext actorContext)
{
    /// <summary>Applies the client's expected PostgreSQL <c>xmin</c> row version before saving.</summary>
    public DomainError? ApplyExpectedRowVersion<TEntity>(TEntity entity, string? rawRowVersion)
        where TEntity : class
    {
        if (string.IsNullOrWhiteSpace(rawRowVersion))
        {
            return null;
        }

        if (!uint.TryParse(rawRowVersion.Trim(), out var expectedVersion))
        {
            return new DomainError("Common.Concurrency.InvalidToken", ErrorKind.Validation);
        }

        db.RowVersionEntry(entity).OriginalValue = expectedVersion;
        return null;
    }

    public async Task BumpCatalogVersionOnlyAsync(
        string catalogKey,
        DateTimeOffset nowUtc,
        CancellationToken ct)
    {
        var version = await db.CatalogVersions
            .FirstOrDefaultAsync(v => v.CatalogKey == catalogKey, ct);
        version?.Bump(nowUtc);
    }

    public async Task BumpVersionAndAuditAsync(
        string catalogKey,
        string entityType,
        Guid entityId,
        string actionCode,
        string summary,
        object? previousState,
        object? newState,
        DateTimeOffset nowUtc,
        CancellationToken ct,
        string? reason = null)
    {
        await BumpCatalogVersionOnlyAsync(catalogKey, nowUtc, ct);

        AuditOnly(entityType, entityId, actionCode, summary, previousState, newState, nowUtc, reason);
    }

    public void AuditOnly(
        string entityType,
        Guid entityId,
        string actionCode,
        string summary,
        object? previousState,
        object? newState,
        DateTimeOffset nowUtc,
        string? reason = null)
    {
        db.AdminAuditLogs.Add(AdminAuditLog.Create(
            moduleArea: "Administration",
            targetEntityType: entityType,
            targetEntityId: entityId,
            actionCode: actionCode,
            summary: summary,
            actorUserId: actorContext.ActorUserId ?? Guid.Empty,
            actorRole: actorContext.ActorRole ?? string.Empty,
            occurredAtUtc: nowUtc,
            reason: string.IsNullOrWhiteSpace(reason) ? null : reason.Trim(),
            previousStateJson: previousState is null ? null : JsonSerializer.Serialize(previousState),
            newStateJson: newState is null ? null : JsonSerializer.Serialize(newState)));
    }

    public static DomainError ConcurrencyConflict()
        => new("Common.Concurrency.Conflict", ErrorKind.Conflict);

    public static bool IsUniqueViolation(DbUpdateException ex)
        => ex.InnerException is PostgresException pg && pg.SqlState == PostgresErrorCodes.UniqueViolation;
}
