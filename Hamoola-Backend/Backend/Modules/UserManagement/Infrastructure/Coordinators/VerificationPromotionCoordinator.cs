using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Hamoola.UserManagement.Infrastructure.Coordinators;

public sealed class VerificationPromotionCoordinator : IVerificationPromotionCoordinator
{
    private readonly UserManagementDbContext _dbContext;
    private readonly ILogger<VerificationPromotionCoordinator> _logger;
    private readonly IFinalDriverVerificationCoordinator? _finalDriverVerificationCoordinator;

    public VerificationPromotionCoordinator(
        UserManagementDbContext dbContext,
        ILogger<VerificationPromotionCoordinator> logger,
        IFinalDriverVerificationCoordinator? finalDriverVerificationCoordinator = null)
    {
        _dbContext = dbContext;
        _logger = logger;
        _finalDriverVerificationCoordinator = finalDriverVerificationCoordinator;
    }

    public async Task<PromotionExecutionResult> PromoteVerifiedProfileAsync(
        PromotionExecutionRequest request,
        CancellationToken cancellationToken = default)
    {
        var vRequest = await _dbContext.VerificationRequests
            .Include(r => r.UserProfile)
            .Include(r => r.Snapshot)
            .FirstOrDefaultAsync(r => r.Id == request.VerificationRequestId, cancellationToken);

        if (vRequest is null || vRequest.UserProfile is null)
        {
            return new PromotionExecutionResult(
                false,
                PromotionFailureReason.RequestNotFound,
                $"Verification request {request.VerificationRequestId} not found.");
        }

        var profile = vRequest.UserProfile;

        // Idempotency: if already approved, return success
        if (vRequest.RequestStatus == "Approved")
        {
            return new PromotionExecutionResult(
                true,
                PromotionFailureReason.None,
                null,
                profile.VerifiedVersion,
                profile.Id);
        }

        await using var transaction = await _dbContext.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            var now = request.ApprovedAtUtc;

            // Atomically claim promotion transition on relational providers to prevent double VerifiedVersion increments
            if (_dbContext.Database.IsRelational())
            {
                var claimedRows = await _dbContext.VerificationRequests
                    .Where(r => r.Id == vRequest.Id && r.RequestStatus != "Approved")
                    .ExecuteUpdateAsync(setters => setters
                        .SetProperty(r => r.RequestStatus, "Approved")
                        .SetProperty(r => r.ReviewerAdminId, request.ReviewerAdminId)
                        .SetProperty(r => r.DecidedAtUtc, now)
                        .SetProperty(r => r.UpdatedAtUtc, now), cancellationToken);

                if (claimedRows == 0)
                {
                    await transaction.RollbackAsync(cancellationToken);
                    var currentVersion = await _dbContext.UserProfiles
                        .AsNoTracking()
                        .Where(p => p.Id == profile.Id)
                        .Select(p => p.VerifiedVersion)
                        .FirstOrDefaultAsync(cancellationToken);

                    return new PromotionExecutionResult(
                        true,
                        PromotionFailureReason.None,
                        null,
                        currentVersion,
                        profile.Id);
                }

                // Clear tracked changes to vRequest so SaveChangesAsync doesn't overwrite the ExecuteUpdate result
                _dbContext.Entry(vRequest).State = EntityState.Detached;
            }
            else
            {
                vRequest.RequestStatus = "Approved";
                vRequest.ReviewerAdminId = request.ReviewerAdminId;
                vRequest.DecidedAtUtc = now;
                vRequest.UpdatedAtUtc = now;
            }

            // 2. Promote Official Identity & Versions (with Legacy Snapshot Compatibility)
            var snapshotId = vRequest.SnapshotId;
            var isNewSnapshotPromotion = profile.ApprovedIdentitySnapshotId != snapshotId;
            if (vRequest.Snapshot is not null && !string.IsNullOrWhiteSpace(vRequest.Snapshot.SnapshotDataPayload))
            {
                if (TryExtractStructuredIdentity(vRequest.Snapshot.SnapshotDataPayload, out var structuredPayload, out var derivedFullName))
                {
                    profile.OfficialIdentityPayload = JsonSerializer.Serialize(structuredPayload);
                    if (isNewSnapshotPromotion)
                    {
                        profile.OfficialIdentityVersion++;
                    }
                    profile.IsIdentityApproved = true;
                    profile.ApprovedIdentitySnapshotId = snapshotId;
                    if (!string.IsNullOrWhiteSpace(derivedFullName))
                    {
                        profile.FullName = derivedFullName;
                    }
                }
                else
                {
                    // Legacy unstructured Snapshot (FullName only):
                    // Do NOT split FullName or fabricate OfficialIdentityPayload; keep OfficialIdentityVersion unchanged (0 for historical).
                    profile.IsIdentityApproved = true;
                    profile.ApprovedIdentitySnapshotId = snapshotId;
                }

                ApplySpecializedProfileData(profile, vRequest.Snapshot.SnapshotDataPayload, now);
            }
            else
            {
                profile.IsIdentityApproved = true;
                profile.ApprovedIdentitySnapshotId = snapshotId;
            }

            // 3. Final Eligibility (VerifiedVersion)
            if (profile.AccountType is UserAccountType.IndividualMerchant or UserAccountType.CompanyMerchant)
            {
                var isCommercialApproved = profile.AccountType == UserAccountType.IndividualMerchant
                    ? await _dbContext.IndividualMerchantProfiles
                        .Where(x => x.UserProfileId == profile.Id)
                        .Select(x => x.IsCommercialApproved)
                        .FirstOrDefaultAsync(cancellationToken)
                    : await _dbContext.CompanyMerchantProfiles
                        .Where(x => x.UserProfileId == profile.Id)
                        .Select(x => x.IsCommercialApproved)
                        .FirstOrDefaultAsync(cancellationToken);

                if (isCommercialApproved && profile.VerificationStatus != "Verified")
                {
                    profile.VerificationStatus = "Verified";
                    profile.VerifiedVersion = profile.VerifiedVersion == 0 ? 1 : profile.VerifiedVersion;
                    profile.ApprovedAtUtc = now;
                }
            }
            else if (profile.AccountType is not UserAccountType.Driver and not UserAccountType.TransportOffice)
            {
                if (profile.VerificationStatus != "Verified")
                {
                    profile.VerificationStatus = "Verified";
                    profile.VerifiedVersion = profile.VerifiedVersion == 0 ? 1 : profile.VerifiedVersion;
                    profile.ApprovedAtUtc = now;
                }
            }
            profile.UpdatedAtUtc = now;

            // 4. Promote Draft
            var draft = await _dbContext.UserProfileDrafts
                .FirstOrDefaultAsync(d => d.UserProfileId == profile.Id, cancellationToken);

            if (draft is not null)
            {
                draft.DraftStatus = "Approved";
                draft.UpdatedAtUtc = now;
            }

            await _dbContext.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            // For Driver: evaluate final verification across Identity + License + Vehicle outside the identity TX
            var finalVerifiedVersion = profile.VerifiedVersion;
            if (profile.AccountType == UserAccountType.Driver && _finalDriverVerificationCoordinator is not null)
            {
                var driverEval = await _finalDriverVerificationCoordinator.EvaluateAndPromoteDriverAsync(
                    new FinalDriverVerificationRequest(profile.UserId, profile.Id, now),
                    cancellationToken);
                finalVerifiedVersion = driverEval.VerifiedVersion;
            }

            _logger.LogInformation(
                "Successfully promoted UserProfile {ProfileId}: VerificationStatus={Status}, VerifiedVersion={VerifiedVersion}, OfficialIdentityVersion={IdentityVersion}",
                profile.Id, profile.VerificationStatus, finalVerifiedVersion, profile.OfficialIdentityVersion);

            return new PromotionExecutionResult(
                true,
                PromotionFailureReason.None,
                null,
                finalVerifiedVersion,
                profile.Id);
        }
        catch (Exception ex)
        {
            await transaction.RollbackAsync(cancellationToken);
            _logger.LogError(ex, "Failed to execute atomic profile promotion for request {RequestId}", request.VerificationRequestId);
            return new PromotionExecutionResult(
                false,
                PromotionFailureReason.DatabaseError,
                ex.Message);
        }
    }

    private void ApplySpecializedProfileData(UserProfile profile, string payloadJson, DateTimeOffset now)
    {
        try
        {
            using var doc = JsonDocument.Parse(payloadJson);
            var root = doc.RootElement;

            if (root.TryGetProperty("fullName", out var fullNameProp) && fullNameProp.ValueKind == JsonValueKind.String)
            {
                var name = fullNameProp.GetString();
                if (!string.IsNullOrWhiteSpace(name))
                {
                    profile.FullName = name;
                }
            }

            var accountTypeStr = profile.AccountType.ToString();

            if (accountTypeStr.Equals("Customer", StringComparison.OrdinalIgnoreCase))
            {
                var individual = _dbContext.IndividualProfiles.Find(profile.Id);
                if (individual is null)
                {
                    individual = new IndividualProfile { UserProfileId = profile.Id, UpdatedAtUtc = now };
                    _dbContext.IndividualProfiles.Add(individual);
                }
                individual.UpdatedAtUtc = now;
            }
            else if (accountTypeStr.Equals("IndividualMerchant", StringComparison.OrdinalIgnoreCase))
            {
                var merchant = _dbContext.IndividualMerchantProfiles.Find(profile.Id);
                if (merchant is null)
                {
                    merchant = new IndividualMerchantProfile { UserProfileId = profile.Id, UpdatedAtUtc = now };
                    _dbContext.IndividualMerchantProfiles.Add(merchant);
                }
                merchant.UpdatedAtUtc = now;
            }
            else if (accountTypeStr.Equals("CompanyMerchant", StringComparison.OrdinalIgnoreCase))
            {
                var companyMerchant = _dbContext.CompanyMerchantProfiles.Find(profile.Id);
                if (companyMerchant is null)
                {
                    companyMerchant = new CompanyMerchantProfile { UserProfileId = profile.Id, UpdatedAtUtc = now };
                    _dbContext.CompanyMerchantProfiles.Add(companyMerchant);
                }
                companyMerchant.UpdatedAtUtc = now;

                var rep = _dbContext.AuthorizedRepresentatives.FirstOrDefault(r => r.CompanyMerchantProfileId == profile.Id);
                if (rep is not null)
                {
                    rep.IsIdentityApproved = true;
                    rep.UpdatedAtUtc = now;
                }
            }
            else if (accountTypeStr.Equals("Driver", StringComparison.OrdinalIgnoreCase))
            {
                var driver = _dbContext.DriverProfiles.Find(profile.Id);
                if (driver is null)
                {
                    driver = new DriverProfile { UserProfileId = profile.Id, UpdatedAtUtc = now };
                    _dbContext.DriverProfiles.Add(driver);
                }
                driver.UpdatedAtUtc = now;
            }
            else if (accountTypeStr.Equals("TransportOffice", StringComparison.OrdinalIgnoreCase))
            {
                var office = _dbContext.TransportOfficeProfiles.Find(profile.Id);
                if (office is null)
                {
                    office = new TransportOfficeProfile { UserProfileId = profile.Id, UpdatedAtUtc = now };
                    _dbContext.TransportOfficeProfiles.Add(office);
                }
                office.UpdatedAtUtc = now;
            }
            else if (accountTypeStr.Equals("TransportCompany", StringComparison.OrdinalIgnoreCase))
            {
                var company = _dbContext.TransportCompanyProfiles.Find(profile.Id);
                if (company is null)
                {
                    company = new TransportCompanyProfile { UserProfileId = profile.Id, UpdatedAtUtc = now };
                    _dbContext.TransportCompanyProfiles.Add(company);
                }
                company.UpdatedAtUtc = now;
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Could not deserialize specialized payload for profile {ProfileId}", profile.Id);
        }
    }

    private static bool TryExtractStructuredIdentity(
        string snapshotPayloadJson,
        out PersonalIdentityPayload? payload,
        out string? derivedFullName)
    {
        payload = null;
        derivedFullName = null;

        try
        {
            using var doc = JsonDocument.Parse(snapshotPayloadJson);
            var root = doc.RootElement;
            if (!root.TryGetProperty("commonIdentity", out var ci) || ci.ValueKind != JsonValueKind.Object)
                return false;

            if (!TryGetNonEmpty(ci, "firstName", out var firstName) ||
                !TryGetNonEmpty(ci, "fatherName", out var fatherName) ||
                !TryGetNonEmpty(ci, "grandfatherName", out var grandfatherName) ||
                !TryGetNonEmpty(ci, "familyName", out var familyName) ||
                !TryGetNonEmpty(ci, "identityType", out var idTypeStr) ||
                !TryGetNonEmpty(ci, "nationality", out var natStr) ||
                !TryGetNonEmpty(ci, "nationalId", out var nationalId) ||
                !TryGetNonEmpty(ci, "issuingAuthority", out var issuingAuthority) ||
                !TryGetNonEmpty(ci, "issueDate", out var issueDateStr) ||
                !TryGetNonEmpty(ci, "expiryDate", out var expiryDateStr) ||
                !TryGetNonEmpty(ci, "placeOfBirth", out var placeOfBirth) ||
                !TryGetNonEmpty(ci, "dateOfBirth", out var dobStr))
            {
                return false;
            }

            if (!Enum.TryParse<IdentityDocumentType>(idTypeStr, true, out var idType) ||
                !Enum.TryParse<NationalityCode>(natStr, true, out var natCode) ||
                !DateOnly.TryParseExact(issueDateStr, "yyyy-MM-dd", out var issueDate) ||
                !DateOnly.TryParseExact(expiryDateStr, "yyyy-MM-dd", out var expiryDate) ||
                !DateOnly.TryParseExact(dobStr, "yyyy-MM-dd", out var dob))
            {
                return false;
            }

            payload = new PersonalIdentityPayload
            {
                FirstName = firstName,
                FatherName = fatherName,
                GrandfatherName = grandfatherName,
                FamilyName = familyName,
                IdentityType = idType,
                Nationality = natCode,
                NationalId = nationalId,
                IssuingAuthority = issuingAuthority,
                IssueDate = issueDate,
                ExpiryDate = expiryDate,
                PlaceOfBirth = placeOfBirth,
                DateOfBirth = dob
            };

            derivedFullName = $"{firstName} {fatherName} {grandfatherName} {familyName}";
            return true;
        }
        catch
        {
            return false;
        }
    }

    private static bool TryGetNonEmpty(JsonElement obj, string propName, out string value)
    {
        value = string.Empty;
        if (!obj.TryGetProperty(propName, out var prop) || prop.ValueKind != JsonValueKind.String)
            return false;

        var raw = prop.GetString();
        if (string.IsNullOrWhiteSpace(raw))
            return false;

        value = raw.Trim();
        return true;
    }
}

