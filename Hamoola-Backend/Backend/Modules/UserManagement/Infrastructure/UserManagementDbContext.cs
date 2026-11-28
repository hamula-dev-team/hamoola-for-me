using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.UserManagement.Infrastructure;

public class UserManagementDbContext : DbContext
{
    public UserManagementDbContext(DbContextOptions<UserManagementDbContext> options)
        : base(options)
    {
    }

    public DbSet<UserProfile> UserProfiles => Set<UserProfile>();
    public DbSet<UserProfileDraft> UserProfileDrafts => Set<UserProfileDraft>();
    public DbSet<IndividualProfile> IndividualProfiles => Set<IndividualProfile>();
    public DbSet<IndividualMerchantProfile> IndividualMerchantProfiles => Set<IndividualMerchantProfile>();
    public DbSet<CompanyMerchantProfile> CompanyMerchantProfiles => Set<CompanyMerchantProfile>();
    public DbSet<CompanyLegalFormCatalog> CompanyLegalFormCatalog => Set<CompanyLegalFormCatalog>();
    public DbSet<AuthorizedRepresentative> AuthorizedRepresentatives => Set<AuthorizedRepresentative>();
    public DbSet<CommercialActivityCatalog> CommercialActivityCatalog => Set<CommercialActivityCatalog>();
    public DbSet<MerchantSelectedActivity> MerchantSelectedActivities => Set<MerchantSelectedActivity>();
    public DbSet<DriverProfile> DriverProfiles => Set<DriverProfile>();
    public DbSet<DriverLicenseDraft> DriverLicenseDrafts => Set<DriverLicenseDraft>();
    public DbSet<TransportOfficeProfile> TransportOfficeProfiles => Set<TransportOfficeProfile>();
    public DbSet<TransportOfficeLicenseDraft> TransportOfficeLicenseDrafts => Set<TransportOfficeLicenseDraft>();
    public DbSet<TransportOfficeActivityAuthorization> TransportOfficeActivityAuthorizations => Set<TransportOfficeActivityAuthorization>();
    public DbSet<TransportOfficeActivityLicenseVersion> TransportOfficeActivityLicenseVersions => Set<TransportOfficeActivityLicenseVersion>();
    public DbSet<TransportLicenseIssuingAuthority> TransportLicenseIssuingAuthorities => Set<TransportLicenseIssuingAuthority>();
    public DbSet<TransportLicenseAuthorityAuditLog> TransportLicenseAuthorityAuditLogs => Set<TransportLicenseAuthorityAuditLog>();
    public DbSet<TransportCompanyProfile> TransportCompanyProfiles => Set<TransportCompanyProfile>();
    public DbSet<TransportCompanyFoundationDraft> TransportCompanyFoundationDrafts => Set<TransportCompanyFoundationDraft>();
    public DbSet<TransportCompanyLicense> TransportCompanyLicenses => Set<TransportCompanyLicense>();
    public DbSet<TransportCompanyLicenseVersion> TransportCompanyLicenseVersions => Set<TransportCompanyLicenseVersion>();
    public DbSet<TransportCompanyLicenseDraft> TransportCompanyLicenseDrafts => Set<TransportCompanyLicenseDraft>();
    public DbSet<TransportCompanyLicenseDraftDocument> TransportCompanyLicenseDraftDocuments => Set<TransportCompanyLicenseDraftDocument>();
    public DbSet<TransportCompanyLicenseVersionDocument> TransportCompanyLicenseVersionDocuments => Set<TransportCompanyLicenseVersionDocument>();
    public DbSet<VerificationDocument> VerificationDocuments => Set<VerificationDocument>();
    public DbSet<ProfileDocument> ProfileDocuments => Set<ProfileDocument>();
    public DbSet<DocumentUploadOperation> DocumentUploadOperations => Set<DocumentUploadOperation>();
    public DbSet<VerificationRequest> VerificationRequests => Set<VerificationRequest>();
    public DbSet<VerificationSnapshot> VerificationSnapshots => Set<VerificationSnapshot>();
    public DbSet<VerificationSnapshotDocument> VerificationSnapshotDocuments => Set<VerificationSnapshotDocument>();
    public DbSet<RegistrationProcess> RegistrationProcesses => Set<RegistrationProcess>();
    public DbSet<RegistrationOperation> RegistrationOperations => Set<RegistrationOperation>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.HasDefaultSchema("user_management");

        modelBuilder.ApplyConfigurationsFromAssembly(typeof(UserManagementDbContext).Assembly);
    }
}

