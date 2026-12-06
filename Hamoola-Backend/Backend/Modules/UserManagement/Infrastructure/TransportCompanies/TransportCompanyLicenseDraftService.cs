using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.TransportPartnerManagement.Application.Features.TransportCompanies;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Domain.Guards;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.UserManagement.Infrastructure.TransportCompanies;

public sealed class TransportCompanyLicenseDraftService(
    UserManagementDbContext dbContext,
    IVerificationCaseIngestionService? caseIngestionService = null) : ITransportCompanyLicenseDraftService
{
    public async Task<DraftOperationResult<TransportCompanyLicenseDraftViewDto>> GetLicenseDraftAsync(
        Guid userId,
        TransportCompanyActivityKind activityKind,
        CancellationToken cancellationToken = default)
    {
        var gate = await ValidateGateAsync(userId, activityKind, cancellationToken);
        if (gate.Error is not null) return gate.Error;

        var profile = gate.Profile!;
        var draft = await dbContext.TransportCompanyLicenseDrafts
            .Include(d => d.TransportLicenseDocument)
            .Include(d => d.DraftDocuments)
                .ThenInclude(dd => dd.Document)
            .OrderByDescending(d => d.CycleNumber)
            .FirstOrDefaultAsync(
                d => d.TransportCompanyProfileId == profile.UserProfileId && d.ActivityKind == activityKind,
                cancellationToken);

        if (draft is null)
        {
            draft = new TransportCompanyLicenseDraft
            {
                Id = Guid.NewGuid(),
                TransportCompanyProfileId = profile.UserProfileId,
                ActivityKind = activityKind,
                CycleNumber = 1,
                EditVersion = 1,
                DraftStatus = TransportCompanyDraftStatus.Draft,
                GeographicScopeType = GeographicScopeType.National,
                CreatedAtUtc = DateTimeOffset.UtcNow,
                UpdatedAtUtc = DateTimeOffset.UtcNow
            };

            dbContext.TransportCompanyLicenseDrafts.Add(draft);
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        return DraftOperationResult<TransportCompanyLicenseDraftViewDto>.Success(BuildView(profile, draft));
    }

    public async Task<DraftOperationResult<TransportCompanyLicenseDraftViewDto>> SaveLicenseDraftAsync(
        Guid userId,
        TransportCompanyActivityKind activityKind,
        UpdateTransportCompanyLicenseRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request is null)
        {
            return DraftOperationResult<TransportCompanyLicenseDraftViewDto>.BadRequest("Invalid request.");
        }

        var gate = await ValidateGateAsync(userId, activityKind, cancellationToken);
        if (gate.Error is not null) return gate.Error;

        var profile = gate.Profile!;
        var draft = await dbContext.TransportCompanyLicenseDrafts
            .Include(d => d.TransportLicenseDocument)
            .Include(d => d.DraftDocuments)
                .ThenInclude(dd => dd.Document)
            .OrderByDescending(d => d.CycleNumber)
            .FirstOrDefaultAsync(
                d => d.TransportCompanyProfileId == profile.UserProfileId && d.ActivityKind == activityKind,
                cancellationToken);

        if (draft is null)
        {
            return DraftOperationResult<TransportCompanyLicenseDraftViewDto>.NotFound("License draft not found.");
        }

        if (draft.DraftStatus is TransportCompanyDraftStatus.Submitted)
        {
            return DraftOperationResult<TransportCompanyLicenseDraftViewDto>.Conflict(
                "License draft is under administrative review and cannot be modified.",
                "LICENSE_DRAFT_LOCKED");
        }

        if (draft.DraftStatus is TransportCompanyDraftStatus.FinalRejected)
        {
            return DraftOperationResult<TransportCompanyLicenseDraftViewDto>.Conflict(
                "Final rejected draft cannot be modified. Start a new cycle instead.",
                "FINAL_REJECTED_IMMUTABLE");
        }

        if (draft.DraftStatus is TransportCompanyDraftStatus.Approved)
        {
            return DraftOperationResult<TransportCompanyLicenseDraftViewDto>.Conflict(
                "License draft is already approved.",
                "LICENSE_ALREADY_APPROVED");
        }

        if (draft.EditVersion != request.ExpectedEditVersion)
        {
            return DraftOperationResult<TransportCompanyLicenseDraftViewDto>.Conflict(
                $"Concurrency conflict: expected edit version {request.ExpectedEditVersion} does not match current version {draft.EditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        if (request.EffectiveFrom.HasValue) draft.EffectiveFrom = request.EffectiveFrom;
        if (request.EffectiveTo.HasValue) draft.EffectiveTo = request.EffectiveTo;
        draft.IsIndefinite = request.IsIndefinite;
        if (request.IsIndefinite) draft.EffectiveTo = null;
        if (request.OfficialDocumentExpiryDate.HasValue) draft.OfficialDocumentExpiryDate = request.OfficialDocumentExpiryDate;
        if (request.TransportLicenseNumber is not null) draft.TransportLicenseNumber = request.TransportLicenseNumber.Trim();
        draft.GeographicScopeType = request.GeographicScopeType;
        if (request.AuthorizedGovernorates is not null) draft.AuthorizedGovernorates = request.AuthorizedGovernorates.ToArray();

        if (request.TransportLicenseDocumentId.HasValue && request.TransportLicenseDocumentId != draft.TransportLicenseDocumentId)
        {
            var oldDocId = draft.TransportLicenseDocumentId;
            draft.TransportLicenseDocumentId = request.TransportLicenseDocumentId;

            var existingPrimary = await dbContext.TransportCompanyLicenseDraftDocuments
                .FirstOrDefaultAsync(
                    dd => dd.LicenseDraftId == draft.Id &&
                          dd.DocumentRole == LicenseDocumentRole.PrimaryCertificate &&
                          dd.IsCurrentCertificate,
                    cancellationToken);

            if (existingPrimary is not null)
            {
                existingPrimary.IsCurrentCertificate = false;
            }

            var draftDoc = new TransportCompanyLicenseDraftDocument
            {
                Id = Guid.NewGuid(),
                LicenseDraftId = draft.Id,
                DocumentId = request.TransportLicenseDocumentId.Value,
                DocumentRole = LicenseDocumentRole.PrimaryCertificate,
                IsCurrentCertificate = true,
                SupersededDocumentId = oldDocId,
                UploadedAtUtc = DateTimeOffset.UtcNow
            };

            dbContext.TransportCompanyLicenseDraftDocuments.Add(draftDoc);
        }

        draft.UpdatedAtUtc = DateTimeOffset.UtcNow;
        draft.EditVersion += 1;

        await dbContext.SaveChangesAsync(cancellationToken);

        await dbContext.Entry(draft).Reference(d => d.TransportLicenseDocument).LoadAsync(cancellationToken);
        await dbContext.Entry(draft).Collection(d => d.DraftDocuments).Query().Include(dd => dd.Document).LoadAsync(cancellationToken);

        return DraftOperationResult<TransportCompanyLicenseDraftViewDto>.Success(BuildView(profile, draft));
    }

    public async Task<DraftOperationResult<TransportCompanyLicenseDraftViewDto>> SubmitLicenseDraftAsync(
        Guid userId,
        TransportCompanyActivityKind activityKind,
        CancellationToken cancellationToken = default)
    {
        var gate = await ValidateGateAsync(userId, activityKind, cancellationToken);
        if (gate.Error is not null) return gate.Error;

        var profile = gate.Profile!;

        // Gate 2 (TC-D15): Foundation must be approved first!
        if (!profile.IsFoundationApproved)
        {
            return DraftOperationResult<TransportCompanyLicenseDraftViewDto>.Conflict(
                "Company foundation must be approved by administration before submitting activity licenses.",
                "FOUNDATION_APPROVAL_REQUIRED");
        }

        var draft = await dbContext.TransportCompanyLicenseDrafts
            .Include(d => d.TransportLicenseDocument)
            .Include(d => d.DraftDocuments)
                .ThenInclude(dd => dd.Document)
            .OrderByDescending(d => d.CycleNumber)
            .FirstOrDefaultAsync(
                d => d.TransportCompanyProfileId == profile.UserProfileId && d.ActivityKind == activityKind,
                cancellationToken);

        if (draft is null)
        {
            return DraftOperationResult<TransportCompanyLicenseDraftViewDto>.NotFound("License draft not found.");
        }

        if (draft.DraftStatus is TransportCompanyDraftStatus.Submitted)
        {
            return DraftOperationResult<TransportCompanyLicenseDraftViewDto>.Conflict(
                "License draft is already submitted.",
                "ALREADY_SUBMITTED");
        }

        if (draft.DraftStatus is TransportCompanyDraftStatus.Approved)
        {
            return DraftOperationResult<TransportCompanyLicenseDraftViewDto>.Conflict(
                "License draft is already approved.",
                "LICENSE_ALREADY_APPROVED");
        }

        if (draft.DraftStatus is TransportCompanyDraftStatus.FinalRejected)
        {
            return DraftOperationResult<TransportCompanyLicenseDraftViewDto>.Conflict(
                "Final rejected draft cannot be submitted. Start a new cycle instead.",
                "FINAL_REJECTED_IMMUTABLE");
        }

        var errors = DraftReadinessValidator.ValidateLicenseDraftReadiness(draft, profile.IsFoundationApproved);
        if (errors.Count > 0)
        {
            return DraftOperationResult<TransportCompanyLicenseDraftViewDto>.BadRequest(
                $"License draft cannot be submitted: {string.Join("; ", errors)}",
                "LICENSE_INCOMPLETE");
        }

        var now = DateTimeOffset.UtcNow;
        var submissionNumber = (await dbContext.VerificationRequests
            .Where(r => r.UserProfileId == profile.UserProfileId && r.DraftSubjectType == DraftSubjectType.TransportCompanyLicense)
            .MaxAsync(r => (int?)r.SubmissionNumber, cancellationToken) ?? 0) + 1;

        var snapshotId = Guid.NewGuid();
        var snapshot = new VerificationSnapshot
        {
            Id = snapshotId,
            UserProfileId = profile.UserProfileId,
            SubmissionNumber = submissionNumber,
            AccountType = UserAccountType.TransportCompany.ToString(),
            DraftSubjectType = DraftSubjectType.TransportCompanyLicense,
            SnapshotDataPayload = JsonSerializer.Serialize(new
            {
                draft.Id,
                draft.TransportCompanyProfileId,
                draft.ActivityKind,
                draft.EditVersion,
                draft.DraftStatus,
                draft.TransportLicenseNumber,
                draft.EffectiveFrom,
                draft.EffectiveTo,
                draft.IsIndefinite,
                draft.OfficialDocumentExpiryDate,
                draft.GeographicScopeType,
                draft.AuthorizedGovernorates,
                draft.TransportLicenseDocumentId,
                draft.CreatedAtUtc,
                draft.UpdatedAtUtc,
                draft.SubmittedAtUtc
            }),
            SnapshotSha256 = string.Empty,
            CapturedAtUtc = now
        };

        var verificationRequest = new VerificationRequest
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.UserProfileId,
            SnapshotId = snapshotId,
            SubmissionNumber = submissionNumber,
            DraftSubjectType = DraftSubjectType.TransportCompanyLicense,
            RequestStatus = "Submitted",
            SubmittedAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
            IngestionStatus = CaseIngestionStatus.NotAttempted
        };

        dbContext.VerificationSnapshots.Add(snapshot);
        dbContext.VerificationRequests.Add(verificationRequest);

        draft.DraftStatus = TransportCompanyDraftStatus.Submitted;
        draft.SubmittedAtUtc = now;
        draft.UpdatedAtUtc = now;

        await dbContext.SaveChangesAsync(cancellationToken);

        if (caseIngestionService is not null)
        {
            var ingestionResult = await caseIngestionService.IngestCaseAsync(new VerificationCaseIngestionRequest(
                verificationRequest.Id,
                profile.UserProfileId,
                profile.UserProfileId,
                snapshot.Id,
                UserAccountType.TransportCompany.ToString(),
                submissionNumber,
                draft.TransportLicenseNumber ?? string.Empty,
                string.Empty,
                now,
                DraftSubjectType.TransportCompanyLicense), cancellationToken);

            if (ingestionResult.Succeeded && ingestionResult.VerificationCaseId.HasValue)
            {
                verificationRequest.IngestionStatus = CaseIngestionStatus.Delivered;
                verificationRequest.IngestionCaseId = ingestionResult.VerificationCaseId.Value;
                verificationRequest.IngestionDeliveredAtUtc = now;
                await dbContext.SaveChangesAsync(cancellationToken);
            }
        }

        return DraftOperationResult<TransportCompanyLicenseDraftViewDto>.Success(BuildView(profile, draft));
    }

    public async Task<DraftOperationResult<TransportCompanyLicenseDraftViewDto>> StartNewLicenseCycleAsync(
        Guid userId,
        TransportCompanyActivityKind activityKind,
        CancellationToken cancellationToken = default)
    {
        var gate = await ValidateGateAsync(userId, activityKind, cancellationToken);
        if (gate.Error is not null) return gate.Error;

        var profile = gate.Profile!;

        var openDraft = await dbContext.TransportCompanyLicenseDrafts
            .FirstOrDefaultAsync(
                d => d.TransportCompanyProfileId == profile.UserProfileId &&
                     d.ActivityKind == activityKind &&
                     (d.DraftStatus == TransportCompanyDraftStatus.Draft ||
                      d.DraftStatus == TransportCompanyDraftStatus.Submitted ||
                      d.DraftStatus == TransportCompanyDraftStatus.ActionRequired),
                cancellationToken);

        if (openDraft is not null)
        {
            return DraftOperationResult<TransportCompanyLicenseDraftViewDto>.Conflict(
                "An open license draft already exists for this activity.",
                "OPEN_DRAFT_EXISTS");
        }

        var isRelational = dbContext.Database.IsRelational();
        await using var tx = isRelational && dbContext.Database.CurrentTransaction is null
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        if (isRelational)
        {
            await dbContext.Database.ExecuteSqlInterpolatedAsync(
                $"SELECT user_profile_id FROM user_management.transport_company_profiles WHERE user_profile_id = {profile.UserProfileId} FOR UPDATE",
                cancellationToken);

            var lockedOpenDraft = await dbContext.TransportCompanyLicenseDrafts
                .AnyAsync(
                    d => d.TransportCompanyProfileId == profile.UserProfileId &&
                         d.ActivityKind == activityKind &&
                         (d.DraftStatus == TransportCompanyDraftStatus.Draft ||
                          d.DraftStatus == TransportCompanyDraftStatus.Submitted ||
                          d.DraftStatus == TransportCompanyDraftStatus.ActionRequired),
                    cancellationToken);

            if (lockedOpenDraft)
            {
                if (tx is not null) await tx.RollbackAsync(cancellationToken);
                return DraftOperationResult<TransportCompanyLicenseDraftViewDto>.Conflict(
                    "An open license draft already exists for this activity.",
                    "OPEN_DRAFT_EXISTS");
            }
        }

        var maxCycle = await dbContext.TransportCompanyLicenseDrafts
            .Where(d => d.TransportCompanyProfileId == profile.UserProfileId && d.ActivityKind == activityKind)
            .MaxAsync(d => (int?)d.CycleNumber, cancellationToken) ?? 0;

        var newDraft = new TransportCompanyLicenseDraft
        {
            Id = Guid.NewGuid(),
            TransportCompanyProfileId = profile.UserProfileId,
            ActivityKind = activityKind,
            CycleNumber = maxCycle + 1,
            EditVersion = 1,
            DraftStatus = TransportCompanyDraftStatus.Draft,
            GeographicScopeType = GeographicScopeType.National,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };

        dbContext.TransportCompanyLicenseDrafts.Add(newDraft);
        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
            if (tx is not null) await tx.CommitAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            if (tx is not null) await tx.RollbackAsync(CancellationToken.None);
            return DraftOperationResult<TransportCompanyLicenseDraftViewDto>.Conflict(
                "An open license draft already exists for this activity.",
                "OPEN_DRAFT_EXISTS");
        }

        return DraftOperationResult<TransportCompanyLicenseDraftViewDto>.Success(BuildView(profile, newDraft));
    }

    public async Task<DraftOperationResult<TransportCompanyLicenseDraftViewDto>> StartEarlyRenewalAsync(
        Guid userId,
        TransportCompanyActivityKind activityKind,
        CancellationToken cancellationToken = default)
    {
        var gate = await ValidateGateAsync(userId, activityKind, cancellationToken);
        if (gate.Error is not null) return gate.Error;

        var profile = gate.Profile!;

        var license = await dbContext.TransportCompanyLicenses
            .Include(l => l.LatestApprovedVersion)
            .FirstOrDefaultAsync(
                l => l.TransportCompanyProfileId == profile.UserProfileId &&
                     l.ActivityKind == activityKind &&
                     l.IsCurrent,
                cancellationToken);

        if (license is null || license.AuthorizationStatus != TransportCompanyAuthorizationStatus.Approved)
        {
            return DraftOperationResult<TransportCompanyLicenseDraftViewDto>.Conflict(
                "Early renewal requires an existing approved license.",
                "NO_APPROVED_LICENSE_FOR_RENEWAL");
        }

        var openDraft = await dbContext.TransportCompanyLicenseDrafts
            .FirstOrDefaultAsync(
                d => d.TransportCompanyProfileId == profile.UserProfileId &&
                     d.ActivityKind == activityKind &&
                     (d.DraftStatus == TransportCompanyDraftStatus.Draft ||
                      d.DraftStatus == TransportCompanyDraftStatus.Submitted ||
                      d.DraftStatus == TransportCompanyDraftStatus.ActionRequired),
                cancellationToken);

        if (openDraft is not null)
        {
            return DraftOperationResult<TransportCompanyLicenseDraftViewDto>.Conflict(
                "An open renewal draft already exists for this activity.",
                "OPEN_DRAFT_EXISTS");
        }

        var maxCycle = await dbContext.TransportCompanyLicenseDrafts
            .Where(d => d.TransportCompanyProfileId == profile.UserProfileId && d.ActivityKind == activityKind)
            .MaxAsync(d => (int?)d.CycleNumber, cancellationToken) ?? 0;

        DateOnly? suggestedEffectiveFrom = null;
        if (license.LatestApprovedVersion?.EffectiveTo.HasValue == true)
        {
            suggestedEffectiveFrom = license.LatestApprovedVersion.EffectiveTo.Value.AddDays(1);
        }

        var renewalDraft = new TransportCompanyLicenseDraft
        {
            Id = Guid.NewGuid(),
            TransportCompanyProfileId = profile.UserProfileId,
            ActivityKind = activityKind,
            CycleNumber = maxCycle + 1,
            EditVersion = 1,
            DraftStatus = TransportCompanyDraftStatus.Draft,
            EffectiveFrom = suggestedEffectiveFrom,
            GeographicScopeType = license.LatestApprovedVersion?.GeographicScopeType ?? GeographicScopeType.National,
            AuthorizedGovernorates = license.LatestApprovedVersion?.AuthorizedGovernorates ?? [],
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };

        dbContext.TransportCompanyLicenseDrafts.Add(renewalDraft);
        await dbContext.SaveChangesAsync(cancellationToken);

        return DraftOperationResult<TransportCompanyLicenseDraftViewDto>.Success(BuildView(profile, renewalDraft));
    }

    private async Task<(TransportCompanyProfile? Profile, DraftOperationResult<TransportCompanyLicenseDraftViewDto>? Error)> ValidateGateAsync(
        Guid userId,
        TransportCompanyActivityKind activityKind,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            return (null, DraftOperationResult<TransportCompanyLicenseDraftViewDto>.BadRequest("User ID cannot be empty."));
        }

        if (!Enum.IsDefined(typeof(TransportCompanyActivityKind), activityKind))
        {
            return (null, DraftOperationResult<TransportCompanyLicenseDraftViewDto>.BadRequest(
                $"Activity '{activityKind}' is not a valid transport company activity kind.",
                "INVALID_ACTIVITY_KIND"));
        }

        var userProfile = await dbContext.UserProfiles
            .Include(p => p.TransportCompanyProfile)
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);

        if (userProfile is null)
        {
            return (null, DraftOperationResult<TransportCompanyLicenseDraftViewDto>.NotFound("User profile not found."));
        }

        if (userProfile.AccountType != UserAccountType.TransportCompany)
        {
            return (null, DraftOperationResult<TransportCompanyLicenseDraftViewDto>.Forbidden(
                "Only TransportCompany accounts may manage transport company licenses.",
                "GATE_1_ACCOUNT_TYPE_MISMATCH"));
        }

        // Strict Gate 1 (TC-D19): Personal identity must be approved before preparing activity licenses
        if (!userProfile.IsIdentityApproved)
        {
            return (null, DraftOperationResult<TransportCompanyLicenseDraftViewDto>.Forbidden(
                "Personal identity must be approved before preparing transport company activity licenses.",
                "PERSONAL_IDENTITY_NOT_VERIFIED"));
        }

        if (userProfile.TransportCompanyProfile is null)
        {
            var tcProfile = new TransportCompanyProfile
            {
                UserProfileId = userProfile.UserId,
                CompanyNameAr = userProfile.FullName,
                UpdatedAtUtc = DateTimeOffset.UtcNow
            };
            dbContext.TransportCompanyProfiles.Add(tcProfile);
            await dbContext.SaveChangesAsync(cancellationToken);
            userProfile.TransportCompanyProfile = tcProfile;
        }

        if (userProfile.TransportCompanyProfile.SelectedActivityKinds is null ||
            !userProfile.TransportCompanyProfile.SelectedActivityKinds.Contains(activityKind))
        {
            return (null, DraftOperationResult<TransportCompanyLicenseDraftViewDto>.Conflict(
                $"Activity '{activityKind}' must be selected before accessing its license draft.",
                "ACTIVITY_NOT_SELECTED"));
        }

        return (userProfile.TransportCompanyProfile, null);
    }

    private static TransportCompanyLicenseDraftViewDto BuildView(
        TransportCompanyProfile profile,
        TransportCompanyLicenseDraft draft)
    {
        var errors = DraftReadinessValidator.ValidateLicenseDraftReadiness(draft, profile.IsFoundationApproved);
        var canSubmit = errors.Count == 0 &&
                        (draft.DraftStatus == TransportCompanyDraftStatus.Draft ||
                         draft.DraftStatus == TransportCompanyDraftStatus.ActionRequired);

        var docDtos = draft.DraftDocuments
            .Select((d, idx) => new TransportCompanyLicenseDraftDocumentDto(
                Id: d.Id,
                LicenseDraftId: d.LicenseDraftId,
                DocumentId: d.DocumentId,
                DocumentRole: d.DocumentRole,
                DocumentRoleName: d.DocumentRole.ToString(),
                SequenceOrder: idx + 1,
                Description: d.ReplacementReason,
                IsCurrentCertificate: d.IsCurrentCertificate,
                SupersededDocumentId: d.SupersededDocumentId,
                FilePath: d.Document?.StoragePath ?? string.Empty,
                OriginalFileName: d.Document?.OriginalFileName ?? string.Empty,
                ContentType: d.Document?.ContentType ?? string.Empty,
                FileSizeBytes: d.Document?.FileSizeBytes ?? 0,
                Sha256Checksum: d.Document?.Sha256Checksum ?? string.Empty,
                CreatedAtUtc: d.UploadedAtUtc))
            .ToList();

        return new TransportCompanyLicenseDraftViewDto(
            Id: draft.Id,
            TransportCompanyProfileId: draft.TransportCompanyProfileId,
            ActivityKind: draft.ActivityKind,
            CycleNumber: draft.CycleNumber,
            EditVersion: draft.EditVersion,
            DraftStatus: draft.DraftStatus,
            EffectiveFrom: draft.EffectiveFrom,
            EffectiveTo: draft.EffectiveTo,
            IsIndefinite: draft.IsIndefinite,
            OfficialDocumentExpiryDate: draft.OfficialDocumentExpiryDate,
            TransportLicenseNumber: draft.TransportLicenseNumber,
            GeographicScopeType: draft.GeographicScopeType ?? GeographicScopeType.National,
            AuthorizedGovernorates: draft.AuthorizedGovernorates ?? [],
            TransportLicenseDocumentId: draft.TransportLicenseDocumentId,
            TransportLicenseDocumentUrl: draft.TransportLicenseDocumentId.HasValue
                ? $"/api/user-management/transport-companies/documents/{draft.TransportLicenseDocumentId}/download"
                : null,
            RejectionReason: draft.RejectionReason,
            ActionRequiredNotes: draft.ActionRequiredNotes,
            SubmittedAtUtc: draft.SubmittedAtUtc,
            ReviewedAtUtc: draft.ReviewedAtUtc,
            CreatedAtUtc: draft.CreatedAtUtc,
            UpdatedAtUtc: draft.UpdatedAtUtc,
            CanSubmit: canSubmit,
            MissingRequirements: errors,
            Documents: docDtos);
    }
}
