namespace Hamoola.Modules.TransportRequests.Domain.Loads;

/// <summary>Structured handling/equipment requirement attached to a load (<c>transport_requests.load_handling_requirements</c>).</summary>
public sealed class LoadHandlingRequirement
{
    private LoadHandlingRequirement() { }

    public Guid LoadId { get; private set; }
    public Guid RequirementId { get; private set; }
    public bool IsMandatory { get; private set; } = true;
    public string? CustomDescription { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static LoadHandlingRequirement Create(
        Guid loadId,
        Guid requirementId,
        bool isMandatory,
        string? customDescription,
        DateTimeOffset nowUtc)
        => new()
        {
            LoadId = loadId,
            RequirementId = requirementId,
            IsMandatory = isMandatory,
            CustomDescription = string.IsNullOrWhiteSpace(customDescription) ? null : customDescription.Trim(),
            CreatedAtUtc = nowUtc,
        };
}
