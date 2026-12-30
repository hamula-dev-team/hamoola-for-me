namespace Hamoola.Modules.Verification.Domain.Entities;

public sealed class RejectionReason
{
    private RejectionReason()
    {
    }

    public string Code { get; private set; } = string.Empty;
    public string TitleAr { get; private set; } = string.Empty;
    public string TitleEn { get; private set; } = string.Empty;
    public string? DescriptionAr { get; private set; }
    public string? DescriptionEn { get; private set; }
    public string DefaultRejectType { get; private set; } = "RETRY";
    public string[] ApplicableSections { get; private set; } = [];
    public bool IsActive { get; private set; } = true;
    public int SortOrder { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }
}
