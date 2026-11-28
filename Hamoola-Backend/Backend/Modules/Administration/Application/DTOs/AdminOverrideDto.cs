using Hamoola.Administration.Domain.Enums;

namespace Hamoola.Administration.Application.DTOs;

public sealed record CaseReopenRequest(
    string Justification);

public sealed record ForceReleaseClaimRequest(
    string Justification);

public sealed record StuckRecoveryRequest(
    string Justification);

public sealed record AdminOverrideOperationDto(
    Guid Id,
    Guid CaseId,
    Guid SuperAdminId,
    string SuperAdminName,
    AdminOverrideType OperationType,
    string Justification,
    string? DetailsPayload,
    DateTimeOffset ExecutedAtUtc);

