using Hamoola.Modules.Verification.Domain.Enums;

namespace Hamoola.Modules.Verification.Domain.Entities;

public sealed class CompanyDraft
{
    private CompanyDraft()
    {
    }

    public Guid RequestId { get; private set; }
    public CompanyRole CompanyRole { get; private set; }
    public string? EnterpriseName { get; private set; }
    public string? CommercialRegistrationNumber { get; private set; }
    public DateOnly? CrExpiryDate { get; private set; }
    public string? TransportLicenseNumber { get; private set; }
    public DateOnly? TransportLicenseExpiryDate { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    public static CompanyDraft Create(
        Guid requestId,
        CompanyRole companyRole,
        string? enterpriseName,
        string? commercialRegistrationNumber,
        DateOnly? crExpiryDate,
        string? transportLicenseNumber,
        DateOnly? transportLicenseExpiryDate,
        DateTimeOffset nowUtc)
    {
        var draft = new CompanyDraft
        {
            RequestId = requestId,
            CreatedAt = nowUtc
        };
        draft.Update(
            companyRole,
            enterpriseName,
            commercialRegistrationNumber,
            crExpiryDate,
            transportLicenseNumber,
            transportLicenseExpiryDate,
            nowUtc);
        return draft;
    }

    public void Update(
        CompanyRole companyRole,
        string? enterpriseName,
        string? commercialRegistrationNumber,
        DateOnly? crExpiryDate,
        string? transportLicenseNumber,
        DateOnly? transportLicenseExpiryDate,
        DateTimeOffset nowUtc)
    {
        CompanyRole = companyRole;
        EnterpriseName = enterpriseName?.Trim();
        CommercialRegistrationNumber = commercialRegistrationNumber?.Trim();
        CrExpiryDate = crExpiryDate;
        TransportLicenseNumber = companyRole == CompanyRole.BusinessShipper ? null : transportLicenseNumber?.Trim();
        TransportLicenseExpiryDate = companyRole == CompanyRole.BusinessShipper ? null : transportLicenseExpiryDate;
        UpdatedAt = nowUtc;
    }
}
