namespace Hamoola.TransportPartnerManagement.Domain.Enums;

/// <summary>
/// Specific role of a document within a license draft or approved version.
/// </summary>
public enum LicenseDocumentRole
{
    PrimaryCertificate = 1,
    OperationalEndorsement = 2,
    SupplementaryDocument = 3,
    CorrectionProof = 4
}
