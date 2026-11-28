using Hamoola.BuildingBlocks.Storage;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Hamoola.UserManagement.Tests.Unit.Drafts;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.UserManagement.Tests.Unit.TransportCompanies;

public static class TransportCompanyTestFixture
{
    public static async Task<(Guid UserId, Guid ProfileId)> CreateTransportCompanyUserAsync(
        UserManagementDbContext db,
        string companyName = "Test Transport Company",
        bool isIdentityApproved = true,
        bool isFoundationApproved = false,
        params TransportCompanyActivityKind[] activities)
    {
        var userId = Guid.NewGuid();
        var profileId = userId;

        var selectedActivities = activities.Length > 0
            ? activities
            : [TransportCompanyActivityKind.GeneralCargo];

        var profile = new UserProfile
        {
            Id = profileId,
            UserId = userId,
            FullName = companyName,
            AccountType = UserAccountType.TransportCompany,
            ProfileType = UserProfileType.TransportCompany,
            VerificationStatus = isIdentityApproved ? "Verified" : "Unverified",
            IsIdentityApproved = isIdentityApproved,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };

        db.UserProfiles.Add(profile);

        var tcProfile = new TransportCompanyProfile
        {
            UserProfileId = userId,
            CompanyNameAr = companyName,
            SelectedActivityKinds = selectedActivities,
            IsFoundationApproved = isFoundationApproved,
            AccountVerificationStatus = isFoundationApproved
                ? TransportCompanyAccountVerificationStatus.FoundationVerified
                : (isIdentityApproved
                    ? TransportCompanyAccountVerificationStatus.IdentityVerified
                    : TransportCompanyAccountVerificationStatus.PendingIdentity),
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };

        db.TransportCompanyProfiles.Add(tcProfile);
        await db.SaveChangesAsync();

        return (userId, profileId);
    }

    public static async Task<CompanyLegalFormCatalog> EnsureLegalFormAsync(UserManagementDbContext db)
    {
        var existing = await db.CompanyLegalFormCatalog.FirstOrDefaultAsync();
        if (existing is not null) return existing;

        var form = new CompanyLegalFormCatalog
        {
            Id = Guid.NewGuid(),
            Code = "LLC",
            NameAr = "شركة ذات مسؤولية محدودة",
            NameEn = "Limited Liability Company",
            IsActive = true,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        db.CompanyLegalFormCatalog.Add(form);
        await db.SaveChangesAsync();
        return form;
    }

    public static async Task<TransportLicenseIssuingAuthority> EnsureIssuingAuthorityAsync(UserManagementDbContext db)
    {
        var existing = await db.TransportLicenseIssuingAuthorities.FirstOrDefaultAsync();
        if (existing is not null) return existing;

        var auth = new TransportLicenseIssuingAuthority
        {
            Id = Guid.NewGuid(),
            Code = "LAND_TRANS_AUTH",
            AuthorityNameAr = "الهيئة العامة لتنظيم شؤون النقل البري",
            AuthorityNameEn = "Land Transport Regulatory Authority",
            GovernorateCode = "Sanaa",
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        db.TransportLicenseIssuingAuthorities.Add(auth);
        await db.SaveChangesAsync();
        return auth;
    }

    public static async Task<VerificationDocument> CreateVerificationDocumentAsync(
        UserManagementDbContext db,
        Guid profileId,
        string documentType = "CommercialRegistration",
        string fileName = "cr_doc.pdf")
    {
        var doc = new VerificationDocument
        {
            Id = Guid.NewGuid(),
            OwnerUserId = profileId,
            StoragePath = $"/storage/docs/{Guid.NewGuid()}_{fileName}",
            OriginalFileName = fileName,
            ContentType = "application/pdf",
            FileSizeBytes = 2048,
            Sha256Checksum = "abc123sha256hashmock",
            CreatedAtUtc = DateTimeOffset.UtcNow
        };

        db.VerificationDocuments.Add(doc);
        await db.SaveChangesAsync();
        return doc;
    }
}
