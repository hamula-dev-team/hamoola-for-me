namespace Hamoola.Administration.Domain.Entities;

/// <summary>
/// Append-only audit history of manual compatibility reviews for a VehicleCombination.
/// </summary>
public sealed class VehicleCombinationCompatibilityReview
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid VehicleCombinationId { get; set; }
    public Guid? TractorCaseId { get; set; }
    public Guid? TrailerCaseId { get; set; }
    public bool IsCompatible { get; set; }
    public Guid ReviewedByAdminId { get; set; }
    public string ReviewedByAdminName { get; set; } = string.Empty;
    public DateTimeOffset ReviewedAtUtc { get; set; }
    public string? Notes { get; set; }
    public int AttemptNumber { get; set; }
}

