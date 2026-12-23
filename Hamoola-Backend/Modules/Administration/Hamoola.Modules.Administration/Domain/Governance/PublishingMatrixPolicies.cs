namespace Hamoola.Modules.Administration.Domain.Governance;

/// <summary>Policy matrix entry in <c>administration.publishing_audience_policies</c>.</summary>
public sealed class PublishingAudiencePolicy : PublishingMatrixPolicyBase
{
    private PublishingAudiencePolicy() { }

    public string AudienceCode { get; private set; } = string.Empty;
    public override string Code => AudienceCode;
}

/// <summary>Policy matrix entry in <c>administration.publishing_distribution_policies</c>.</summary>
public sealed class PublishingDistributionPolicy : PublishingMatrixPolicyBase
{
    private PublishingDistributionPolicy() { }

    public string DistributionScopeCode { get; private set; } = string.Empty;
    public override string Code => DistributionScopeCode;
}

/// <summary>Policy matrix entry in <c>administration.pricing_mode_policies</c>.</summary>
public sealed class PricingModePolicy : PublishingMatrixPolicyBase
{
    private PricingModePolicy() { }

    public string PricingModeCode { get; private set; } = string.Empty;
    public override string Code => PricingModeCode;
}
