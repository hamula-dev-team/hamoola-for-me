using Hamoola.Administration.Domain.Enums;

namespace Hamoola.Administration.Domain.Entities;

public sealed class RejectionReasonItem
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid DecisionId { get; set; }
    public RejectionTargetType TargetType { get; set; }
    public string? TargetIdentifier { get; set; }
    public string ReasonCode { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public bool RequiresReplacement { get; set; }

    public VerificationDecision? Decision { get; set; }
}

