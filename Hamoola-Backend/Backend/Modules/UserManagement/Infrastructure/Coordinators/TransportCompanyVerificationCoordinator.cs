using System.Data.Common;
using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Domain.Guards;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.Logging;

namespace Hamoola.UserManagement.Infrastructure.Coordinators;

public sealed class TransportCompanyVerificationCoordinator(
    UserManagementDbContext dbContext,
    ILogger<TransportCompanyVerificationCoordinator> logger) : ITransportCompanyVerificationCoordinator
{
    public async Task<PromotionExecutionResult> PromoteTransportCompanyAsync(
        TransportCompanyPromotionRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request.DraftSubjectType == DraftSubjectType.TransportCompanyFoundation)
        {
            return await PromoteFoundationAsync(request, cancellationToken);
        }

        if (request.DraftSubjectType == DraftSubjectType.TransportCompanyLicense)
        {
            return await PromoteLicenseAsync(request, cancellationToken);
        }

        return new PromotionExecutionResult(
            false,
            PromotionFailureReason.InvalidState,
            $"Unsupported draft subject type {request.DraftSubjectType} for TransportCompany.");
    }

    private async Task<PromotionExecutionResult> PromoteFoundationAsync(
        TransportCompanyPromotionRequest request,
        CancellationToken cancellationToken)
    {
        var ownsTransaction = request.SharedTransaction is null;
        IDbContextTransaction? ownedTx = null;

        try
        {
            ownedTx = await AttachOrBeginTransactionAsync(request.SharedTransaction, cancellationToken);

            var profile = await dbContext.TransportCompanyProfiles
                .Include(p => p.UserProfile)
                .FirstOrDefaultAsync(p => p.UserProfileId == request.UserId, cancellationToken);

            if (profile is null)
            {
                await RollbackIfOwnedAsync(ownedTx, cancellationToken);
                return new PromotionExecutionResult(
                    false,
                    PromotionFailureReason.RequestNotFound,
                    $"Transport company profile not found for user {request.UserId}.");
            }

            var vRequest = await dbContext.VerificationRequests
                .Include(r => r.Snapshot)
                .FirstOrDefaultAsync(r => r.Id == request.VerificationRequestId, cancellationToken);

            var (snapshotDraftId, _) = ExtractSnapshotMetadata(vRequest?.Snapshot?.SnapshotDataPayload);
            var targetDraftId = request.TargetDraftId ?? snapshotDraftId;

            var draft = targetDraftId.HasValue
                ? await dbContext.TransportCompanyFoundationDrafts
                    .FirstOrDefaultAsync(d => d.Id == targetDraftId.Value && d.TransportCompanyProfileId == profile.UserProfileId, cancellationToken)
                : await dbContext.TransportCompanyFoundationDrafts
                    .OrderByDescending(d => d.CycleNumber)
                    .FirstOrDefaultAsync(d => d.TransportCompanyProfileId == profile.UserProfileId, cancellationToken);

            if (draft is null)
            {
                await RollbackIfOwnedAsync(ownedTx, cancellationToken);
                return new PromotionExecutionResult(
                    false,
                    PromotionFailureReason.RequestNotFound,
                    $"Foundation draft not found for user {request.UserId}.");
            }

            // Idempotency guard: never re-promote or double-increment VerifiedVersion
            if (draft.DraftStatus == TransportCompanyDraftStatus.Approved ||
                vRequest?.RequestStatus == "Approved")
            {
                if (ownedTx is not null)
                {
                    await ownedTx.CommitAsync(cancellationToken);
                }
                return new PromotionExecutionResult(
                    true,
                    PromotionFailureReason.None,
                    null,
                    profile.UserProfile?.VerifiedVersion ?? 1,
                    profile.UserProfileId);
            }

            if (draft.DraftStatus == TransportCompanyDraftStatus.FinalRejected)
            {
                await RollbackIfOwnedAsync(ownedTx, cancellationToken);
                return new PromotionExecutionResult(
                    false,
                    PromotionFailureReason.InvalidState,
                    "FinalRejected foundation draft cannot be promoted.");
            }

            var errors = DraftReadinessValidator.ValidateFoundationDraftReadiness(draft);
            if (errors.Count > 0)
            {
                await RollbackIfOwnedAsync(ownedTx, cancellationToken);
                return new PromotionExecutionResult(
                    false,
                    PromotionFailureReason.InvalidState,
                    $"Cannot approve incomplete foundation draft: {string.Join("; ", errors)}");
            }

            var now = request.ApprovedAtUtc;

            draft.DraftStatus = TransportCompanyDraftStatus.Approved;
            draft.ReviewedAtUtc = now;
            draft.ReviewedByAdminId = request.ReviewerAdminId;
            draft.UpdatedAtUtc = now;

            if (vRequest is not null)
            {
                vRequest.RequestStatus = "Approved";
                vRequest.ReviewerAdminId = request.ReviewerAdminId;
                vRequest.DecidedAtUtc = now;
                vRequest.UpdatedAtUtc = now;
            }

            profile.CompanyNameAr = draft.CompanyNameAr;
            profile.CompanyNameEn = draft.CompanyNameEn;
            profile.LegalFormId = draft.LegalFormId;
            profile.CommercialRegistrationNumber = draft.CommercialRegistrationNumber;
            profile.TaxNumber = draft.TaxNumber;
            profile.FoundationDocumentId = draft.CommercialRegistrationDocumentId;
            profile.IsFoundationApproved = true;

            var today = YemenCalendarTimeProvider.TodayInYemen;
            var licensesList = await dbContext.TransportCompanyLicenses
                .Include(l => l.ActiveEffectiveVersion)
                .Where(l => l.TransportCompanyProfileId == profile.UserProfileId && l.IsCurrent)
                .ToListAsync(cancellationToken);

            profile.AccountVerificationStatus = AccountVerificationStatusCalculator.Calculate(
                profile.UserProfile?.IsIdentityApproved ?? false,
                draft,
                true,
                licensesList,
                today);

            profile.UpdatedAtUtc = now;

            if (profile.UserProfile is not null)
            {
                profile.UserProfile.VerifiedVersion = profile.UserProfile.VerifiedVersion == 0 ? 1 : profile.UserProfile.VerifiedVersion + 1;
                profile.UserProfile.UpdatedAtUtc = now;
            }

            await dbContext.SaveChangesAsync(cancellationToken);
            if (ownedTx is not null)
            {
                await ownedTx.CommitAsync(cancellationToken);
            }

            logger.LogInformation("Successfully promoted TransportCompany foundation for User {UserId}", request.UserId);

            return new PromotionExecutionResult(
                true,
                PromotionFailureReason.None,
                null,
                profile.UserProfile?.VerifiedVersion ?? 1,
                profile.UserProfileId);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            if (ownsTransaction)
            {
                await RollbackIfOwnedAsync(ownedTx, cancellationToken);
                logger.LogError(ex, "Failed to promote TransportCompany foundation for User {UserId}", request.UserId);
                return new PromotionExecutionResult(false, PromotionFailureReason.DatabaseError, ex.Message);
            }

            dbContext.ChangeTracker.Clear();
            throw;
        }
        finally
        {
            if (ownedTx is not null)
            {
                await ownedTx.DisposeAsync();
            }
        }
    }

    private async Task<PromotionExecutionResult> PromoteLicenseAsync(
        TransportCompanyPromotionRequest request,
        CancellationToken cancellationToken)
    {
        var ownsTransaction = request.SharedTransaction is null;
        IDbContextTransaction? ownedTx = null;

        try
        {
            ownedTx = await AttachOrBeginTransactionAsync(request.SharedTransaction, cancellationToken);

            var profile = await dbContext.TransportCompanyProfiles
                .Include(p => p.UserProfile)
                .FirstOrDefaultAsync(p => p.UserProfileId == request.UserId, cancellationToken);

            if (profile is null)
            {
                await RollbackIfOwnedAsync(ownedTx, cancellationToken);
                return new PromotionExecutionResult(
                    false,
                    PromotionFailureReason.RequestNotFound,
                    $"Transport company profile not found for user {request.UserId}.");
            }

            // Gate 2 (TC-D15): Foundation must be approved first
            if (!profile.IsFoundationApproved)
            {
                await RollbackIfOwnedAsync(ownedTx, cancellationToken);
                return new PromotionExecutionResult(
                    false,
                    PromotionFailureReason.InvalidState,
                    "Cannot approve activity license before company foundation is approved.");
            }

            var vRequest = await dbContext.VerificationRequests
                .Include(r => r.Snapshot)
                .FirstOrDefaultAsync(r => r.Id == request.VerificationRequestId, cancellationToken);

            var (snapshotDraftId, snapshotActivityKind) = ExtractSnapshotMetadata(vRequest?.Snapshot?.SnapshotDataPayload);
            var targetDraftId = request.TargetDraftId ?? snapshotDraftId;
            var resolvedActivityString = !string.IsNullOrWhiteSpace(request.ActivityKind)
                ? request.ActivityKind
                : snapshotActivityKind;

            TransportCompanyLicenseDraft? draft = null;
            if (targetDraftId.HasValue)
            {
                draft = await dbContext.TransportCompanyLicenseDrafts
                    .Include(d => d.DraftDocuments)
                        .ThenInclude(dd => dd.Document)
                    .FirstOrDefaultAsync(
                        d => d.Id == targetDraftId.Value && d.TransportCompanyProfileId == profile.UserProfileId,
                        cancellationToken);
            }

            TransportCompanyActivityKind activityKind;
            if (draft is not null)
            {
                activityKind = draft.ActivityKind;
            }
            else if (TryParseActivityKind(resolvedActivityString, out activityKind))
            {
                draft = await dbContext.TransportCompanyLicenseDrafts
                    .Include(d => d.DraftDocuments)
                        .ThenInclude(dd => dd.Document)
                    .OrderByDescending(d => d.CycleNumber)
                    .FirstOrDefaultAsync(
                        d => d.TransportCompanyProfileId == profile.UserProfileId && d.ActivityKind == activityKind,
                        cancellationToken);
            }
            else
            {
                var submittedDraft = await dbContext.TransportCompanyLicenseDrafts
                    .Include(d => d.DraftDocuments)
                        .ThenInclude(dd => dd.Document)
                    .OrderByDescending(d => d.SubmittedAtUtc)
                    .FirstOrDefaultAsync(
                        d => d.TransportCompanyProfileId == profile.UserProfileId && d.DraftStatus == TransportCompanyDraftStatus.Submitted,
                        cancellationToken);

                if (submittedDraft is null)
                {
                    await RollbackIfOwnedAsync(ownedTx, cancellationToken);
                    return new PromotionExecutionResult(
                        false,
                        PromotionFailureReason.InvalidState,
                        $"Activity kind could not be determined for user {request.UserId}.");
                }

                draft = submittedDraft;
                activityKind = submittedDraft.ActivityKind;
            }

            if (draft is null)
            {
                await RollbackIfOwnedAsync(ownedTx, cancellationToken);
                return new PromotionExecutionResult(
                    false,
                    PromotionFailureReason.RequestNotFound,
                    $"License draft for activity {activityKind} not found for user {request.UserId}.");
            }

            // Multi-layer Idempotency check BEFORE mutating VerifiedVersion or inserting LicenseVersion
            var alreadyPromotedVersion = await dbContext.TransportCompanyLicenseVersions
                .AsNoTracking()
                .AnyAsync(v =>
                    (request.VerificationRequestId != Guid.Empty && v.SourceVerificationRequestId == request.VerificationRequestId) ||
                    v.SourceDraftId == draft.Id,
                    cancellationToken);

            if (alreadyPromotedVersion ||
                vRequest?.RequestStatus == "Approved" ||
                draft.DraftStatus == TransportCompanyDraftStatus.Approved)
            {
                if (ownedTx is not null)
                {
                    await ownedTx.CommitAsync(cancellationToken);
                }
                return new PromotionExecutionResult(
                    true,
                    PromotionFailureReason.None,
                    null,
                    profile.UserProfile?.VerifiedVersion ?? 1,
                    profile.UserProfileId);
            }

            if (draft.DraftStatus == TransportCompanyDraftStatus.FinalRejected)
            {
                await RollbackIfOwnedAsync(ownedTx, cancellationToken);
                return new PromotionExecutionResult(
                    false,
                    PromotionFailureReason.InvalidState,
                    "FinalRejected license draft cannot be promoted.");
            }

            var errors = DraftReadinessValidator.ValidateLicenseDraftReadiness(draft, profile.IsFoundationApproved);
            if (errors.Count > 0)
            {
                await RollbackIfOwnedAsync(ownedTx, cancellationToken);
                return new PromotionExecutionResult(
                    false,
                    PromotionFailureReason.InvalidState,
                    $"Cannot approve incomplete license draft: {string.Join("; ", errors)}");
            }

            var now = request.ApprovedAtUtc;
            var today = YemenCalendarTimeProvider.TodayInYemen;

            if (dbContext.Database.IsRelational())
            {
                await dbContext.Database.ExecuteSqlInterpolatedAsync(
                    $"SELECT user_profile_id FROM user_management.transport_company_profiles WHERE user_profile_id = {profile.UserProfileId} FOR UPDATE",
                    cancellationToken);
            }

            var license = await dbContext.TransportCompanyLicenses
                .Include(l => l.Versions)
                .FirstOrDefaultAsync(
                    l => l.TransportCompanyProfileId == profile.UserProfileId &&
                         l.ActivityKind == activityKind &&
                         l.IsCurrent,
                    cancellationToken);

            if (license is null)
            {
                license = new TransportCompanyLicense
                {
                    Id = Guid.NewGuid(),
                    TransportCompanyProfileId = profile.UserProfileId,
                    ActivityKind = activityKind,
                    AuthorizationStatus = TransportCompanyAuthorizationStatus.Approved,
                    IsCurrent = true,
                    CreatedAtUtc = now,
                    UpdatedAtUtc = now
                };
                dbContext.TransportCompanyLicenses.Add(license);
                await dbContext.SaveChangesAsync(cancellationToken);
            }
            else if (license.AuthorizationStatus == TransportCompanyAuthorizationStatus.Suspended)
            {
                await RollbackIfOwnedAsync(ownedTx, cancellationToken);
                return new PromotionExecutionResult(
                    false,
                    PromotionFailureReason.InvalidState,
                    $"License is in {license.AuthorizationStatus} status and cannot be promoted.");
            }
            else if (license.AuthorizationStatus == TransportCompanyAuthorizationStatus.Revoked)
            {
                // TC-D25 / TC-D26 / TC-D28: Archive targeted Revoked license (is_current = false) and its versions atomically
                var oldRevokedLicenseId = license.Id;
                if (dbContext.Database.IsRelational())
                {
                    var affectedParentRows = await dbContext.TransportCompanyLicenses
                        .Where(l => l.Id == oldRevokedLicenseId &&
                                    l.AuthorizationStatus == TransportCompanyAuthorizationStatus.Revoked &&
                                    l.IsCurrent)
                        .ExecuteUpdateAsync(s => s
                            .SetProperty(l => l.IsCurrent, false)
                            .SetProperty(l => l.UpdatedAtUtc, now), cancellationToken);

                    if (affectedParentRows != 1)
                    {
                        throw new InvalidOperationException(
                            $"Expected 1 Revoked license archival row for {oldRevokedLicenseId}, affected {affectedParentRows}.");
                    }

                    await dbContext.TransportCompanyLicenseVersions
                        .Where(v => v.TransportCompanyLicenseId == oldRevokedLicenseId && v.IsCurrent)
                        .ExecuteUpdateAsync(s => s.SetProperty(v => v.IsCurrent, false), cancellationToken);

                    dbContext.Entry(license).State = EntityState.Detached;
                }
                else
                {
                    license.IsCurrent = false;
                    license.UpdatedAtUtc = now;
                    foreach (var oldVer in license.Versions)
                    {
                        oldVer.IsCurrent = false;
                    }
                }

                license = new TransportCompanyLicense
                {
                    Id = Guid.NewGuid(),
                    TransportCompanyProfileId = profile.UserProfileId,
                    ActivityKind = activityKind,
                    AuthorizationStatus = TransportCompanyAuthorizationStatus.Approved,
                    IsCurrent = true,
                    CreatedAtUtc = now,
                    UpdatedAtUtc = now
                };
                dbContext.TransportCompanyLicenses.Add(license);
                await dbContext.SaveChangesAsync(cancellationToken);
            }
            else
            {
                license.AuthorizationStatus = TransportCompanyAuthorizationStatus.Approved;
                license.UpdatedAtUtc = now;
            }

            var maxVersion = await dbContext.TransportCompanyLicenseVersions
                .Where(v => v.TransportCompanyLicenseId == license.Id)
                .MaxAsync(v => (int?)v.VersionNumber, cancellationToken) ?? 0;

            var newVersionNumber = maxVersion + 1;

            var primaryDocumentId = draft.TransportLicenseDocumentId
                ?? draft.DraftDocuments.FirstOrDefault(dd => dd.DocumentRole == LicenseDocumentRole.PrimaryCertificate && dd.IsCurrentCertificate)?.DocumentId
                ?? throw new InvalidOperationException("License draft is missing a primary certificate document.");

            var licenseVersion = new TransportCompanyLicenseVersion
            {
                Id = Guid.NewGuid(),
                TransportCompanyLicenseId = license.Id,
                TransportCompanyProfileId = profile.UserProfileId,
                ActivityKind = activityKind,
                IsCurrent = true,
                VersionNumber = newVersionNumber,
                EffectiveFrom = draft.EffectiveFrom!.Value,
                EffectiveTo = draft.EffectiveTo,
                IsIndefinite = draft.IsIndefinite,
                OfficialDocumentExpiryDate = draft.OfficialDocumentExpiryDate,
                TransportLicenseNumber = draft.TransportLicenseNumber ?? string.Empty,
                GeographicScopeType = draft.GeographicScopeType ?? GeographicScopeType.National,
                AuthorizedGovernorates = draft.AuthorizedGovernorates ?? [],
                ApprovedLicenseDocumentId = primaryDocumentId,
                SourceVerificationRequestId = request.VerificationRequestId == Guid.Empty ? null : request.VerificationRequestId,
                SourceDraftId = draft.Id,
                CreatedAtUtc = now
            };

            dbContext.TransportCompanyLicenseVersions.Add(licenseVersion);

            dbContext.TransportCompanyLicenseVersionDocuments.Add(new TransportCompanyLicenseVersionDocument
            {
                Id = Guid.NewGuid(),
                LicenseVersionId = licenseVersion.Id,
                DocumentId = primaryDocumentId,
                DocumentRole = LicenseDocumentRole.PrimaryCertificate,
                FrozenAtUtc = now
            });

            foreach (var dd in draft.DraftDocuments.Where(d => d.IsCurrentCertificate && d.DocumentId != primaryDocumentId))
            {
                dbContext.TransportCompanyLicenseVersionDocuments.Add(new TransportCompanyLicenseVersionDocument
                {
                    Id = Guid.NewGuid(),
                    LicenseVersionId = licenseVersion.Id,
                    DocumentId = dd.DocumentId,
                    DocumentRole = dd.DocumentRole,
                    FrozenAtUtc = now
                });
            }

            license.LatestApprovedVersionId = licenseVersion.Id;

            var isCurrentlyEffective = licenseVersion.EffectiveFrom <= today &&
                                       (licenseVersion.IsIndefinite || !licenseVersion.EffectiveTo.HasValue || licenseVersion.EffectiveTo.Value >= today);

            if (isCurrentlyEffective)
            {
                license.ActiveEffectiveVersionId = licenseVersion.Id;
            }

            draft.DraftStatus = TransportCompanyDraftStatus.Approved;
            draft.ReviewedAtUtc = now;
            draft.ReviewedByAdminId = request.ReviewerAdminId;
            draft.UpdatedAtUtc = now;

            if (vRequest is not null)
            {
                vRequest.RequestStatus = "Approved";
                vRequest.ReviewerAdminId = request.ReviewerAdminId;
                vRequest.DecidedAtUtc = now;
                vRequest.UpdatedAtUtc = now;
            }

            var allLicenses = await dbContext.TransportCompanyLicenses
                .Include(l => l.ActiveEffectiveVersion)
                .Where(l => l.TransportCompanyProfileId == profile.UserProfileId && l.IsCurrent)
                .ToListAsync(cancellationToken);

            profile.AccountVerificationStatus = AccountVerificationStatusCalculator.Calculate(
                profile.UserProfile?.IsIdentityApproved ?? false,
                null,
                profile.IsFoundationApproved,
                allLicenses,
                today);

            profile.UpdatedAtUtc = now;

            if (profile.UserProfile is not null)
            {
                profile.UserProfile.VerifiedVersion = profile.UserProfile.VerifiedVersion == 0 ? 1 : profile.UserProfile.VerifiedVersion + 1;
                profile.UserProfile.UpdatedAtUtc = now;
            }

            await dbContext.SaveChangesAsync(cancellationToken);
            if (ownedTx is not null)
            {
                await ownedTx.CommitAsync(cancellationToken);
            }

            logger.LogInformation("Successfully promoted TransportCompany license for User {UserId}, Activity {ActivityKind}", request.UserId, activityKind);

            return new PromotionExecutionResult(
                true,
                PromotionFailureReason.None,
                null,
                profile.UserProfile?.VerifiedVersion ?? 1,
                profile.UserProfileId);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            if (ownsTransaction)
            {
                await RollbackIfOwnedAsync(ownedTx, cancellationToken);
                logger.LogError(ex, "Failed to promote TransportCompany license for User {UserId}", request.UserId);
                return new PromotionExecutionResult(false, PromotionFailureReason.DatabaseError, ex.Message);
            }

            dbContext.ChangeTracker.Clear();
            throw;
        }
        finally
        {
            if (ownedTx is not null)
            {
                await ownedTx.DisposeAsync();
            }
        }
    }

    private async Task<IDbContextTransaction?> AttachOrBeginTransactionAsync(
        DbTransaction? sharedTransaction,
        CancellationToken cancellationToken)
    {
        if (sharedTransaction is not null)
        {
            var connection = sharedTransaction.Connection
                ?? throw new InvalidOperationException("SharedTransaction must have an open database connection.");

            if (dbContext.Database.GetDbConnection() != connection)
            {
                dbContext.Database.SetDbConnection(connection);
            }

            await dbContext.Database.UseTransactionAsync(sharedTransaction, cancellationToken);
            return null;
        }

        return dbContext.Database.IsRelational()
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;
    }

    private static async Task RollbackIfOwnedAsync(IDbContextTransaction? ownedTx, CancellationToken cancellationToken)
    {
        if (ownedTx is not null)
        {
            await ownedTx.RollbackAsync(cancellationToken);
        }
    }

    internal static (Guid? DraftId, string? ActivityKind) ExtractSnapshotMetadata(string? snapshotPayload)
    {
        if (string.IsNullOrWhiteSpace(snapshotPayload))
        {
            return (null, null);
        }

        try
        {
            using var doc = JsonDocument.Parse(snapshotPayload);
            if (doc.RootElement.ValueKind != JsonValueKind.Object)
            {
                return (null, null);
            }

            Guid? draftId = null;
            if (doc.RootElement.TryGetProperty("Id", out var idProp) && idProp.ValueKind == JsonValueKind.String &&
                Guid.TryParse(idProp.GetString(), out var parsedId))
            {
                draftId = parsedId;
            }

            string? activityKind = null;
            if (doc.RootElement.TryGetProperty("ActivityKind", out var actProp))
            {
                if (actProp.ValueKind == JsonValueKind.Number && actProp.TryGetInt32(out var actNum))
                {
                    activityKind = actNum.ToString();
                }
                else if (actProp.ValueKind == JsonValueKind.String)
                {
                    activityKind = actProp.GetString();
                }
            }

            return (draftId, activityKind);
        }
        catch (JsonException)
        {
            return (null, null);
        }
    }

    internal static bool TryParseActivityKind(string? value, out TransportCompanyActivityKind kind)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            kind = default;
            return false;
        }

        if (int.TryParse(value, out var intVal) && Enum.IsDefined(typeof(TransportCompanyActivityKind), intVal))
        {
            kind = (TransportCompanyActivityKind)intVal;
            return true;
        }

        return Enum.TryParse(value, true, out kind) && Enum.IsDefined(typeof(TransportCompanyActivityKind), kind);
    }
}
