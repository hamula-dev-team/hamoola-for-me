using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.TransportPartnerManagement.Application.Features.TransportOffices;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Hamoola.UserManagement.Infrastructure.Coordinators;

public sealed class TransportOfficeVerificationCoordinator(
    UserManagementDbContext dbContext,
    ILogger<TransportOfficeVerificationCoordinator> logger) : ITransportOfficeVerificationCoordinator
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true
    };

    public async Task<PromotionExecutionResult> PromoteTransportOfficeAsync(
        TransportOfficePromotionRequest request,
        CancellationToken cancellationToken = default)
    {
        var vRequest = await dbContext.VerificationRequests
            .Include(r => r.UserProfile)
            .Include(r => r.Snapshot)
            .FirstOrDefaultAsync(r => r.Id == request.VerificationRequestId, cancellationToken);

        if (vRequest is null || vRequest.UserProfile is null || vRequest.Snapshot is null)
        {
            return new PromotionExecutionResult(
                false,
                PromotionFailureReason.RequestNotFound,
                $"TransportOffice verification request {request.VerificationRequestId} not found.");
        }

        var profile = vRequest.UserProfile;
        if (vRequest.RequestStatus == "Approved")
        {
            return new PromotionExecutionResult(
                true,
                PromotionFailureReason.None,
                null,
                profile.VerifiedVersion,
                profile.Id);
        }

        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            var now = request.ApprovedAtUtc;

            // Lock/claim VerificationRequest atomically to prevent double promotion
            if (dbContext.Database.IsRelational())
            {
                var claimedRows = await dbContext.VerificationRequests
                    .Where(r => r.Id == vRequest.Id && r.RequestStatus != "Approved")
                    .ExecuteUpdateAsync(setters => setters
                        .SetProperty(r => r.RequestStatus, "Approved")
                        .SetProperty(r => r.ReviewerAdminId, request.ReviewerAdminId)
                        .SetProperty(r => r.DecidedAtUtc, now)
                        .SetProperty(r => r.UpdatedAtUtc, now), cancellationToken);

                if (claimedRows == 0)
                {
                    await transaction.RollbackAsync(cancellationToken);
                    var currentVersion = await dbContext.UserProfiles
                        .AsNoTracking()
                        .Where(p => p.Id == profile.Id)
                        .Select(p => p.VerifiedVersion)
                        .FirstOrDefaultAsync(cancellationToken);

                    return new PromotionExecutionResult(true, PromotionFailureReason.None, null, currentVersion, profile.Id);
                }

                dbContext.Entry(vRequest).State = EntityState.Detached;

                // Row lock on TransportOfficeProfile to serialize parallel CargoOffice & CargoAgency approvals
                await dbContext.Database.ExecuteSqlInterpolatedAsync(
                    $"SELECT user_profile_id FROM user_management.transport_office_profiles WHERE user_profile_id = {profile.Id} FOR UPDATE",
                    cancellationToken);
            }
            else
            {
                vRequest.RequestStatus = "Approved";
                vRequest.ReviewerAdminId = request.ReviewerAdminId;
                vRequest.DecidedAtUtc = now;
                vRequest.UpdatedAtUtc = now;
            }

            var office = await dbContext.TransportOfficeProfiles
                .Include(o => o.ActivityAuthorizations)
                .FirstOrDefaultAsync(o => o.UserProfileId == profile.Id, cancellationToken);

            if (office is null)
            {
                office = new TransportOfficeProfile { UserProfileId = profile.Id, UpdatedAtUtc = now };
                dbContext.TransportOfficeProfiles.Add(office);
            }

            var snapshotDocs = await dbContext.VerificationSnapshotDocuments
                .AsNoTracking()
                .Where(d => d.SnapshotId == vRequest.Snapshot.Id)
                .ToListAsync(cancellationToken);

            if (request.DraftSubjectType == DraftSubjectType.TransportOfficeFoundation)
            {
                var foundationData = ExtractFoundationData(vRequest.Snapshot.SnapshotDataPayload);
                if (foundationData is null)
                {
                    await transaction.RollbackAsync(cancellationToken);
                    return new PromotionExecutionResult(
                        false,
                        PromotionFailureReason.InvalidState,
                        "Foundation snapshot payload is missing or invalid.");
                }

                var hasSubstantialChange = office.IsFoundationApproved && IsSubstantialFoundationChange(office, foundationData);

                office.CommercialRegistrationNumber = foundationData.CommercialRegistrationNumber;
                office.LegalEntityName = foundationData.LegalEntityName;
                office.RegisteredCommercialActivitiesText = foundationData.RegisteredCommercialActivitiesText;
                office.CommercialIssuingOffice = foundationData.CommercialIssuingOffice;
                office.CommercialRegistrationDate = foundationData.CommercialRegistrationDate;
                office.CommercialRenewalOrExpiryDate = foundationData.CommercialRenewalOrExpiryDate;
                office.EntityLegalNature = foundationData.EntityLegalNature;
                office.LegalFormCode = foundationData.LegalFormCode;
                office.OtherLegalFormName = foundationData.OtherLegalFormName;
                office.FormationDocumentNumber = foundationData.FormationDocumentNumber;
                office.FormationDate = foundationData.FormationDate;
                office.RepresentativeCapacity = foundationData.RepresentativeCapacity;
                office.RepresentationBasis = foundationData.RepresentationBasis;
                office.AuthorizationDocumentNumber = foundationData.AuthorizationDocumentNumber;
                office.AuthorizationIssueDate = foundationData.AuthorizationIssueDate;
                office.AuthorizationIssuingAuthority = foundationData.AuthorizationIssuingAuthority;
                office.AuthorizationExpiryDate = foundationData.AuthorizationExpiryDate;
                office.ChamberMembershipNumber = foundationData.ChamberMembershipNumber;
                office.ChamberIssuingAuthority = foundationData.ChamberIssuingAuthority;
                office.ChamberCardExpiryDate = foundationData.ChamberCardExpiryDate;

                office.ApprovedCommercialRegistryDocumentId = snapshotDocs
                    .FirstOrDefault(d => d.DocumentType is TransportOfficeDocumentTypes.CommercialRegistryPdf or TransportOfficeDocumentTypes.CommercialRegistryFront)?.DocumentId;
                office.ApprovedFormationDocumentId = snapshotDocs
                    .FirstOrDefault(d => d.DocumentType is TransportOfficeDocumentTypes.CombinedFormationDocument or TransportOfficeDocumentTypes.ArticlesOfAssociation or TransportOfficeDocumentTypes.OtherFormationDocument or TransportOfficeDocumentTypes.SoleProprietorshipFormationDocument)?.DocumentId;
                office.ApprovedAuthorizationDocumentId = snapshotDocs
                    .FirstOrDefault(d => d.DocumentType is TransportOfficeDocumentTypes.AdministrativeAppointmentDecision or TransportOfficeDocumentTypes.RepresentativeAuthorization or TransportOfficeDocumentTypes.LegalPowerOfAttorney)?.DocumentId;
                office.ApprovedChamberCardDocumentId = snapshotDocs
                    .FirstOrDefault(d => d.DocumentType == TransportOfficeDocumentTypes.ChamberOfCommerceCard)?.DocumentId;

                office.IsFoundationApproved = true;
                office.ApprovedFoundationSnapshotId = vRequest.Snapshot.Id;
                office.FoundationVerifiedVersion++;
                office.ApprovedAtUtc ??= now;
                office.UpdatedAtUtc = now;

                if (hasSubstantialChange)
                {
                    foreach (var auth in office.ActivityAuthorizations.Where(a => a.CurrentApprovedVersionId.HasValue))
                    {
                        // Never auto-suspend/revoke; only flag for administrative review
                        auth.FoundationChangeReviewRecommended = true;
                        auth.UpdatedAtUtc = now;
                    }
                }

                var draft = await dbContext.UserProfileDrafts
                    .FirstOrDefaultAsync(d => d.UserProfileId == profile.Id, cancellationToken);
                if (draft is not null)
                {
                    draft.OfficeFoundationDraftStatus = "Approved";
                    draft.OfficeFoundationUpdatedAtUtc = now;
                }
            }
            else if (request.DraftSubjectType is DraftSubjectType.TransportOfficeCargoOfficeLicense or DraftSubjectType.TransportOfficeCargoAgencyLicense)
            {
                var activityKind = request.DraftSubjectType == DraftSubjectType.TransportOfficeCargoOfficeLicense
                    ? TransportOfficeActivityKind.CargoTransportOffice
                    : TransportOfficeActivityKind.CargoTransportAgency;

                var (licenseData, submittedSnapId, submittedVer) = ExtractLicenseSnapshot(vRequest.Snapshot.SnapshotDataPayload);
                if (licenseData is null || !submittedSnapId.HasValue)
                {
                    await transaction.RollbackAsync(cancellationToken);
                    return new PromotionExecutionResult(
                        false,
                        PromotionFailureReason.InvalidState,
                        "License snapshot payload or SubmittedAgainstFoundationSnapshotId is missing.");
                }

                // Check if foundation changed substantially while this license was under review
                if (office.FoundationVerifiedVersion != submittedVer && !request.ConfirmFoundationVersionChange)
                {
                    var prevFoundationSnap = await dbContext.VerificationSnapshots
                        .AsNoTracking()
                        .FirstOrDefaultAsync(s => s.Id == submittedSnapId.Value, cancellationToken);
                    var prevData = prevFoundationSnap is not null ? ExtractFoundationData(prevFoundationSnap.SnapshotDataPayload) : null;
                    if (prevData is not null && IsSubstantialFoundationChange(office, prevData))
                    {
                        await transaction.RollbackAsync(cancellationToken);
                        return new PromotionExecutionResult(
                            false,
                            PromotionFailureReason.InvalidState,
                            "FOUNDATION_VERSION_CHANGED_SUBSTANTIALLY: Foundation changed substantially during license review. Explicit confirmation is required.");
                    }
                }

                var primaryDoc = snapshotDocs.FirstOrDefault();
                if (primaryDoc is null)
                {
                    await transaction.RollbackAsync(cancellationToken);
                    return new PromotionExecutionResult(
                        false,
                        PromotionFailureReason.InvalidState,
                        "License snapshot does not contain an attached license document.");
                }

                var auth = office.ActivityAuthorizations
                    .FirstOrDefault(a => a.ActivityKind == activityKind);

                if (auth is null)
                {
                    auth = new TransportOfficeActivityAuthorization
                    {
                        Id = Guid.NewGuid(),
                        TransportOfficeProfileId = office.UserProfileId,
                        ActivityKind = activityKind,
                        AuthorizationStatus = TransportOfficeAuthorizationStatus.NotApproved,
                        CurrentVersionNumber = 0,
                        CreatedAtUtc = now,
                        UpdatedAtUtc = now
                    };
                    dbContext.TransportOfficeActivityAuthorizations.Add(auth);
                    office.ActivityAuthorizations.Add(auth);
                }

                var nextVersionNum = auth.CurrentVersionNumber + 1;
                var reviewedSnapId = office.ApprovedFoundationSnapshotId ?? submittedSnapId.Value;
                var reviewedVer = office.FoundationVerifiedVersion > 0 ? office.FoundationVerifiedVersion : submittedVer;

                var versionEntity = new TransportOfficeActivityLicenseVersion
                {
                    Id = Guid.NewGuid(),
                    ActivityAuthorizationId = auth.Id,
                    VersionNumber = nextVersionNum,
                    LicenseSnapshotId = vRequest.Snapshot.Id,
                    VerificationRequestId = vRequest.Id,
                    ApprovedLicenseDocumentId = primaryDoc.DocumentId,
                    TransportLicenseNumber = licenseData.TransportLicenseNumber ?? string.Empty,
                    IssuingAuthorityId = licenseData.IssuingAuthorityId,
                    CustomIssuingAuthorityName = licenseData.CustomIssuingAuthorityName,
                    LicenseGovernorateCode = licenseData.LicenseGovernorateCode ?? string.Empty,
                    LicenseBranchName = licenseData.LicenseBranchName,
                    LicensedEntityName = licenseData.LicensedEntityName ?? string.Empty,
                    LicensedActivityText = licenseData.LicensedActivityText ?? string.Empty,
                    TransportCategory = licenseData.TransportCategory,
                    LicenseIssueDate = licenseData.LicenseIssueDate ?? DateOnly.FromDateTime(now.UtcDateTime),
                    LicenseExpiryDate = licenseData.LicenseExpiryDate,
                    SubmittedAgainstFoundationSnapshotId = submittedSnapId.Value,
                    SubmittedAgainstFoundationVersion = submittedVer,
                    LastReviewedFoundationSnapshotId = reviewedSnapId,
                    LastReviewedFoundationVersion = reviewedVer,
                    ApprovedByAdminId = request.ReviewerAdminId,
                    ApprovedAtUtc = now
                };
                dbContext.TransportOfficeActivityLicenseVersions.Add(versionEntity);

                auth.CurrentApprovedVersionId = versionEntity.Id;
                auth.CurrentVersionNumber = nextVersionNum;
                auth.ApprovedLicenseDocumentId = primaryDoc.DocumentId;
                auth.LicenseExpiryDate = licenseData.LicenseExpiryDate;
                auth.LastReviewedFoundationSnapshotId = reviewedSnapId;
                auth.LastReviewedFoundationVersion = reviewedVer;
                auth.ConcurrencyVersion++;
                auth.UpdatedAtUtc = now;

                // Protect Suspended/Revoked decisions: never auto-reactivate on license renewal approval
                if (auth.AuthorizationStatus is TransportOfficeAuthorizationStatus.NotApproved or TransportOfficeAuthorizationStatus.Approved)
                {
                    auth.AuthorizationStatus = TransportOfficeAuthorizationStatus.Approved;
                }
                // Note: Do NOT automatically clear FoundationChangeReviewRecommended if an open review flag exists.

                var licenseDraft = await dbContext.TransportOfficeLicenseDrafts
                    .FirstOrDefaultAsync(d => d.UserProfileId == profile.Id && d.ActivityKind == activityKind, cancellationToken);
                if (licenseDraft is not null)
                {
                    licenseDraft.DraftStatus = "Approved";
                    licenseDraft.UpdatedAtUtc = now;
                }
            }
            else
            {
                await transaction.RollbackAsync(cancellationToken);
                return new PromotionExecutionResult(
                    false,
                    PromotionFailureReason.InvalidState,
                    $"Unsupported DraftSubjectType '{request.DraftSubjectType}' for TransportOffice promotion.");
            }

            // Evaluate final Verified eligibility:
            // IsIdentityApproved && IsFoundationApproved && >= 1 activity with (AuthorizationStatus == Approved && CurrentApprovedVersionId != null)
            var hasActiveApprovedActivity = office.ActivityAuthorizations.Any(a =>
                a.AuthorizationStatus == TransportOfficeAuthorizationStatus.Approved &&
                a.CurrentApprovedVersionId.HasValue);

            if (profile.IsIdentityApproved && office.IsFoundationApproved && hasActiveApprovedActivity && profile.VerificationStatus != "Verified")
            {
                profile.VerificationStatus = "Verified";
                profile.VerifiedVersion = profile.VerifiedVersion == 0 ? 1 : profile.VerifiedVersion;
                profile.ApprovedAtUtc ??= now;
                profile.UpdatedAtUtc = now;
            }

            await dbContext.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            logger.LogInformation(
                "Promoted TransportOffice {ProfileId} for {SubjectType}. VerificationStatus={Status}, VerifiedVersion={Version}",
                profile.Id, request.DraftSubjectType, profile.VerificationStatus, profile.VerifiedVersion);

            return new PromotionExecutionResult(
                true,
                PromotionFailureReason.None,
                null,
                profile.VerifiedVersion,
                profile.Id);
        }
        catch (Exception ex)
        {
            await transaction.RollbackAsync(cancellationToken);
            logger.LogError(ex, "Failed to promote TransportOffice request {RequestId}", request.VerificationRequestId);
            return new PromotionExecutionResult(
                false,
                PromotionFailureReason.DatabaseError,
                ex.Message);
        }
    }

    private static bool IsSubstantialFoundationChange(TransportOfficeProfile current, TransportOfficeFoundationDraftData incoming) =>
        !string.Equals(current.LegalEntityName, incoming.LegalEntityName, StringComparison.OrdinalIgnoreCase) ||
        current.EntityLegalNature != incoming.EntityLegalNature ||
        !string.Equals(current.LegalFormCode, incoming.LegalFormCode, StringComparison.OrdinalIgnoreCase) ||
        !string.Equals(current.OtherLegalFormName, incoming.OtherLegalFormName, StringComparison.OrdinalIgnoreCase) ||
        !string.Equals(current.CommercialRegistrationNumber, incoming.CommercialRegistrationNumber, StringComparison.OrdinalIgnoreCase);

    private static TransportOfficeFoundationDraftData? ExtractFoundationData(string snapshotJson)
    {
        try
        {
            using var doc = JsonDocument.Parse(snapshotJson);
            if (!doc.RootElement.TryGetProperty("foundation", out var el)) return null;
            return JsonSerializer.Deserialize<TransportOfficeFoundationDraftData>(el.GetRawText(), JsonOptions);
        }
        catch
        {
            return null;
        }
    }

    private static (TransportOfficeLicenseDraftData? Data, Guid? SubmittedSnapId, int SubmittedVer) ExtractLicenseSnapshot(string snapshotJson)
    {
        try
        {
            using var doc = JsonDocument.Parse(snapshotJson);
            var root = doc.RootElement;
            TransportOfficeLicenseDraftData? data = null;
            if (root.TryGetProperty("license", out var licEl))
            {
                data = JsonSerializer.Deserialize<TransportOfficeLicenseDraftData>(licEl.GetRawText(), JsonOptions);
            }

            Guid? snapId = null;
            if (root.TryGetProperty("submittedAgainstFoundationSnapshotId", out var sEl) &&
                Guid.TryParse(sEl.GetString(), out var parsed))
            {
                snapId = parsed;
            }

            var ver = root.TryGetProperty("submittedAgainstFoundationVersion", out var vEl) && vEl.TryGetInt32(out var v) ? v : 0;
            return (data, snapId, ver);
        }
        catch
        {
            return (null, null, 0);
        }
    }
}
