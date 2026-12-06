using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.MerchantManagement.Application.Features.Commercial;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Hamoola.UserManagement.Infrastructure.Coordinators;

public sealed class CommercialVerificationCoordinator(
    UserManagementDbContext dbContext,
    ILogger<CommercialVerificationCoordinator> logger) : ICommercialVerificationCoordinator
{
    private static readonly string[] IndividualDocumentTypes =
    [
        "CommercialRegistryPdf",
        "CommercialRegistryFront",
        "CommercialRegistryBack",
        "TaxCard"
    ];

    public async Task<PromotionExecutionResult> PromoteCommercialAsync(
        CommercialPromotionRequest request,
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
                $"Commercial verification request {request.VerificationRequestId} not found.");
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
            }
            else
            {
                vRequest.RequestStatus = "Approved";
                vRequest.ReviewerAdminId = request.ReviewerAdminId;
                vRequest.DecidedAtUtc = now;
                vRequest.UpdatedAtUtc = now;
            }

            if (request.DraftSubjectType == DraftSubjectType.IndividualMerchantCommercial)
            {
                var merchant = await dbContext.IndividualMerchantProfiles
                    .FirstOrDefaultAsync(x => x.UserProfileId == profile.Id, cancellationToken);
                if (merchant is null)
                {
                    merchant = new IndividualMerchantProfile { UserProfileId = profile.Id, UpdatedAtUtc = now };
                    dbContext.IndividualMerchantProfiles.Add(merchant);
                }

                var payload = JsonSerializer.Deserialize<IndividualMerchantDraftData>(
                    vRequest.Snapshot.SnapshotDataPayload,
                    new JsonSerializerOptions { PropertyNameCaseInsensitive = true });

                if (payload is not null)
                {
                    merchant.BusinessName = payload.BusinessName;
                    merchant.CommercialRegistrationNumber = payload.CommercialRegistrationNumber;
                    merchant.PrimaryActivityCode = payload.PrimaryActivityCode;
                    merchant.BusinessActivityName = payload.BusinessActivityName;
                    merchant.IssuingOffice = payload.IssuingOffice;
                    merchant.RegistrationDate = payload.RegistrationDate;
                    merchant.RenewalOrExpiryDate = payload.RenewalOrExpiryDate;
                    merchant.RegisteredAddress = payload.RegisteredAddress;
                    merchant.City = payload.City;
                    merchant.BusinessDescription = payload.BusinessDescription;
                    merchant.TaxNumber = payload.TaxNumber;
                }

                merchant.IsCommercialApproved = true;
                merchant.ApprovedCommercialSnapshotId = vRequest.Snapshot.Id;
                merchant.ApprovedAtUtc = now;
                merchant.UpdatedAtUtc = now;
            }
            else if (request.DraftSubjectType == DraftSubjectType.CompanyMerchantCommercial)
            {
                var company = await dbContext.CompanyMerchantProfiles
                    .Include(x => x.Representative)
                    .FirstOrDefaultAsync(x => x.UserProfileId == profile.Id, cancellationToken);
                if (company is null)
                {
                    company = new CompanyMerchantProfile { UserProfileId = profile.Id, UpdatedAtUtc = now };
                    dbContext.CompanyMerchantProfiles.Add(company);
                }

                var payload = JsonSerializer.Deserialize<CompanyMerchantDraftData>(
                    vRequest.Snapshot.SnapshotDataPayload,
                    new JsonSerializerOptions { PropertyNameCaseInsensitive = true });

                if (payload is not null)
                {
                    company.CompanyLegalName = payload.CompanyLegalName;
                    company.TradeName = payload.TradeName;
                    company.LegalForm = payload.LegalForm;
                    company.LegalFormCode = payload.LegalFormCode;
                    company.OtherLegalFormName = payload.OtherLegalFormName;
                    company.CommercialRegistrationNumber = payload.CommercialRegistrationNumber;
                    company.TaxNumber = payload.TaxNumber;
                    company.PrimaryActivityCode = payload.PrimaryActivityCode;
                    company.SecondaryActivitySummary = payload.SecondaryActivitySummary;
                    company.IssuingOffice = payload.IssuingOffice;
                    company.RegistrationDate = payload.RegistrationDate;
                    company.RenewalOrExpiryDate = payload.RenewalOrExpiryDate;
                    company.Governorate = payload.Governorate;
                    company.District = payload.District;
                    company.RegisteredAddress = payload.RegisteredAddress;
                    company.CompanyPurpose = payload.CompanyPurpose;
                    company.RegisteredActivitiesText = payload.RegisteredActivitiesText;
                    company.RegisteredCapital = payload.RegisteredCapital;
                    company.OfficialEmail = payload.OfficialEmail;
                    company.OfficialPhone = payload.OfficialPhone;
                    company.BusinessDescription = payload.BusinessDescription;

                    if (payload.Representative is not null)
                    {
                        var rep = company.Representative;
                        if (rep is null)
                        {
                            rep = new AuthorizedRepresentative
                            {
                                Id = Guid.NewGuid(),
                                CompanyMerchantProfileId = company.UserProfileId,
                                UpdatedAtUtc = now
                            };
                            dbContext.AuthorizedRepresentatives.Add(rep);
                            company.Representative = rep;
                        }

                        var (approvedFullName, approvedDocType, approvedDocNumber) = ExtractApprovedIdentitySnapshot(profile);
                        rep.FullName = approvedFullName;
                        rep.IdentityDocumentType = approvedDocType;
                        rep.IdentityDocumentNumber = approvedDocNumber;
                        rep.ApprovedIdentitySnapshotId = profile.ApprovedIdentitySnapshotId;
                        rep.ApprovedIdentityVersion = profile.OfficialIdentityVersion;

                        rep.RepresentativeCapacity = payload.Representative.RepresentativeCapacity ?? string.Empty;
                        rep.RepresentationBasis = payload.Representative.RepresentationBasis;
                        rep.DocumentNumber = payload.Representative.DocumentNumber;
                        rep.IssuingAuthority = payload.Representative.IssuingAuthority;
                        rep.IssueDate = payload.Representative.IssueDate;
                        rep.ValidityStartDate = payload.Representative.ValidityStartDate;
                        rep.ScopeOfPowers = payload.Representative.ScopeOfPowers;
                        rep.AuthorizationExpiryDate = payload.Representative.AuthorizationExpiryDate;
                        rep.IsIdentityApproved = profile.IsIdentityApproved;
                        rep.RepresentativeStatus = profile.IsIdentityApproved
                            ? RepresentativeStatus.Active
                            : RepresentativeStatus.Pending;
                        rep.SuspensionReason = null;
                        rep.SuspendedByAdminId = null;
                        rep.SuspendedAtUtc = null;
                        rep.UpdatedAtUtc = now;
                    }

                    if (payload.DraftSelectedActivityIds is { Count: > 0 } draftActivityIds)
                    {
                        var existingActivities = await dbContext.MerchantSelectedActivities
                            .Where(x => x.UserProfileId == profile.Id)
                            .ToListAsync(cancellationToken);
                        dbContext.MerchantSelectedActivities.RemoveRange(existingActivities);

                        foreach (var actId in draftActivityIds.Distinct())
                        {
                            dbContext.MerchantSelectedActivities.Add(new MerchantSelectedActivity
                            {
                                Id = Guid.NewGuid(),
                                UserProfileId = profile.Id,
                                ActivityCatalogId = actId,
                                CreatedAtUtc = now
                            });
                        }
                    }
                }

                company.IsCommercialApproved = true;
                company.ApprovedCommercialSnapshotId = vRequest.Snapshot.Id;
                company.ApprovedAtUtc = now;
                company.UpdatedAtUtc = now;
            }

            // Final verification requires BOTH Personal Identity AND Commercial Verification
            if (profile.IsIdentityApproved && profile.VerificationStatus != "Verified")
            {
                profile.VerificationStatus = "Verified";
                profile.VerifiedVersion = profile.VerifiedVersion == 0 ? 1 : profile.VerifiedVersion;
                profile.ApprovedAtUtc = now;
            }
            profile.UpdatedAtUtc = now;

            var draft = await dbContext.UserProfileDrafts
                .FirstOrDefaultAsync(d => d.UserProfileId == profile.Id, cancellationToken);
            if (draft is not null)
            {
                if (request.DraftSubjectType == DraftSubjectType.CompanyMerchantCommercial)
                {
                    draft.CommercialDraftStatus = "Approved";
                    draft.CommercialUpdatedAtUtc = now;
                }
                else
                {
                    draft.DraftStatus = "Approved";
                    draft.UpdatedAtUtc = now;
                }
            }

            await dbContext.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            logger.LogInformation(
                "Commercial verification promoted for UserProfile {ProfileId} (SubjectType={SubjectType}, VerificationStatus={Status})",
                profile.Id, request.DraftSubjectType, profile.VerificationStatus);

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
            logger.LogError(ex, "Failed to promote commercial verification for request {RequestId}", request.VerificationRequestId);
            return new PromotionExecutionResult(
                false,
                PromotionFailureReason.DatabaseError,
                ex.Message);
        }
    }

    public async Task<DraftReopenExecutionResult> ReopenCommercialDraftForActionRequiredAsync(
        CommercialDraftReopenRequest request,
        CancellationToken cancellationToken = default)
    {
        var vRequest = await dbContext.VerificationRequests
            .Include(r => r.UserProfile)
            .FirstOrDefaultAsync(r => r.Id == request.VerificationRequestId, cancellationToken);

        if (vRequest is null || vRequest.UserProfile is null)
        {
            return new DraftReopenExecutionResult(
                false,
                DraftReopenFailureReason.DraftNotFound,
                $"Verification request {request.VerificationRequestId} not found.");
        }

        var profile = vRequest.UserProfile;
        var draft = await dbContext.UserProfileDrafts
            .FirstOrDefaultAsync(d => d.UserProfileId == profile.Id, cancellationToken);

        if (draft is null)
        {
            return new DraftReopenExecutionResult(
                false,
                DraftReopenFailureReason.DraftNotFound,
                $"UserProfileDraft for profile {profile.Id} not found.");
        }

        if (vRequest.RequestStatus == "Rejected")
        {
            return new DraftReopenExecutionResult(true, DraftReopenFailureReason.None, null, draft.Id);
        }

        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            var now = request.RejectedAtUtc;

            if (dbContext.Database.IsRelational())
            {
                var claimedRows = await dbContext.VerificationRequests
                    .Where(r => r.Id == vRequest.Id && r.RequestStatus != "Rejected")
                    .ExecuteUpdateAsync(setters => setters
                        .SetProperty(r => r.RequestStatus, "Rejected")
                        .SetProperty(r => r.ReviewerAdminId, request.ReviewerAdminId)
                        .SetProperty(r => r.DecidedAtUtc, now)
                        .SetProperty(r => r.UpdatedAtUtc, now), cancellationToken);

                if (claimedRows == 0)
                {
                    await transaction.RollbackAsync(cancellationToken);
                    return new DraftReopenExecutionResult(true, DraftReopenFailureReason.None, null, draft.Id);
                }

                dbContext.Entry(vRequest).State = EntityState.Detached;
            }
            else
            {
                vRequest.RequestStatus = "Rejected";
                vRequest.ReviewerAdminId = request.ReviewerAdminId;
                vRequest.DecidedAtUtc = now;
                vRequest.UpdatedAtUtc = now;
            }

            if (request.DraftSubjectType == DraftSubjectType.CompanyMerchantCommercial)
            {
                draft.CommercialDraftStatus = "Draft";
                draft.CommercialEditVersion++;
                draft.CommercialUpdatedAtUtc = now;
            }
            else
            {
                draft.DraftStatus = "Draft";
                draft.EditVersion++;
                draft.UpdatedAtUtc = now;
            }

            var rejectedDocReasons = request.RejectionReasons
                .Where(r => r.RequiresReplacement && !string.IsNullOrWhiteSpace(r.TargetIdentifier))
                .ToDictionary(r => r.TargetIdentifier!, r => r.Description, StringComparer.OrdinalIgnoreCase);

            if (rejectedDocReasons.Count > 0)
            {
                var docTypesToCheck = request.DraftSubjectType == DraftSubjectType.CompanyMerchantCommercial
                    ? CompanyMerchantDocumentTypes.AllAllowed
                    : (IReadOnlySet<string>)IndividualDocumentTypes.ToHashSet(StringComparer.OrdinalIgnoreCase);

                var activeDocs = await dbContext.ProfileDocuments
                    .Where(d => d.UserProfileId == profile.Id &&
                                docTypesToCheck.Contains(d.DocumentType) &&
                                d.DocumentStatus != "Superseded")
                    .ToListAsync(cancellationToken);

                foreach (var doc in activeDocs)
                {
                    if (rejectedDocReasons.TryGetValue(doc.DocumentType, out var reason))
                    {
                        doc.DocumentStatus = "Rejected";
                        doc.RejectionReason = reason;
                    }
                }
            }

            await dbContext.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            return new DraftReopenExecutionResult(true, DraftReopenFailureReason.None, null, draft.Id);
        }
        catch (Exception ex)
        {
            await transaction.RollbackAsync(cancellationToken);
            logger.LogError(ex, "Failed to reopen commercial draft for request {RequestId}", request.VerificationRequestId);
            return new DraftReopenExecutionResult(
                false,
                DraftReopenFailureReason.DatabaseError,
                ex.Message);
        }
    }

    private static (string FullName, IdentityDocumentType DocType, string DocNumber) ExtractApprovedIdentitySnapshot(UserProfile profile)
    {
        if (string.IsNullOrWhiteSpace(profile.OfficialIdentityPayload))
        {
            return (profile.FullName, IdentityDocumentType.NationalId, string.Empty);
        }

        try
        {
            using var doc = JsonDocument.Parse(profile.OfficialIdentityPayload);
            var root = doc.RootElement;
            var fullName = root.TryGetProperty("fullName", out var fn) && fn.ValueKind == JsonValueKind.String
                ? fn.GetString() ?? profile.FullName
                : profile.FullName;
            var docNum = root.TryGetProperty("nationalId", out var nid) && nid.ValueKind == JsonValueKind.String
                ? nid.GetString() ?? string.Empty
                : string.Empty;
            return (fullName, IdentityDocumentType.NationalId, docNum);
        }
        catch
        {
            return (profile.FullName, IdentityDocumentType.NationalId, string.Empty);
        }
    }
}
