using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.TransportPartnerManagement.Application.Features.TransportCompanies;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Domain.Guards;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.UserManagement.Infrastructure.TransportCompanies;

public sealed class TransportCompanyFoundationDraftService(
    UserManagementDbContext dbContext,
    IVerificationCaseIngestionService? caseIngestionService = null) : ITransportCompanyFoundationDraftService
{
    public async Task<DraftOperationResult<TransportCompanyFoundationDraftViewDto>> GetMyFoundationDraftAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var gate = await ValidateGateAsync(userId, cancellationToken);
        if (gate.Error is not null) return gate.Error;

        var profile = gate.Profile!;
        var draft = await dbContext.TransportCompanyFoundationDrafts
            .Include(d => d.LegalForm)
            .Include(d => d.CommercialRegistrationDocument)
            .OrderByDescending(d => d.CycleNumber)
            .FirstOrDefaultAsync(d => d.TransportCompanyProfileId == profile.UserProfileId, cancellationToken);

        if (draft is null)
        {
            draft = new TransportCompanyFoundationDraft
            {
                Id = Guid.NewGuid(),
                TransportCompanyProfileId = profile.UserProfileId,
                CycleNumber = 1,
                EditVersion = 1,
                DraftStatus = TransportCompanyDraftStatus.Draft,
                CompanyNameAr = profile.CompanyNameAr,
                CompanyNameEn = profile.CompanyNameEn,
                LegalFormId = profile.LegalFormId,
                CommercialRegistrationNumber = profile.CommercialRegistrationNumber,
                TaxNumber = profile.TaxNumber,
                CommercialRegistrationDocumentId = profile.FoundationDocumentId,
                CreatedAtUtc = DateTimeOffset.UtcNow,
                UpdatedAtUtc = DateTimeOffset.UtcNow
            };

            dbContext.TransportCompanyFoundationDrafts.Add(draft);
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        return DraftOperationResult<TransportCompanyFoundationDraftViewDto>.Success(BuildView(profile, draft));
    }

    public async Task<DraftOperationResult<TransportCompanyFoundationDraftViewDto>> SaveFoundationDraftAsync(
        Guid userId,
        UpdateTransportCompanyFoundationRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request is null)
        {
            return DraftOperationResult<TransportCompanyFoundationDraftViewDto>.BadRequest("Invalid request.");
        }

        var gate = await ValidateGateAsync(userId, cancellationToken);
        if (gate.Error is not null) return gate.Error;

        var profile = gate.Profile!;
        var draft = await dbContext.TransportCompanyFoundationDrafts
            .Include(d => d.LegalForm)
            .Include(d => d.CommercialRegistrationDocument)
            .OrderByDescending(d => d.CycleNumber)
            .FirstOrDefaultAsync(d => d.TransportCompanyProfileId == profile.UserProfileId, cancellationToken);

        if (draft is null)
        {
            return DraftOperationResult<TransportCompanyFoundationDraftViewDto>.NotFound("No active foundation draft found.");
        }

        if (draft.DraftStatus is TransportCompanyDraftStatus.Submitted)
        {
            return DraftOperationResult<TransportCompanyFoundationDraftViewDto>.Conflict(
                "Foundation draft is under administrative review and cannot be modified.",
                "FOUNDATION_DRAFT_LOCKED");
        }

        if (draft.DraftStatus is TransportCompanyDraftStatus.FinalRejected)
        {
            return DraftOperationResult<TransportCompanyFoundationDraftViewDto>.Conflict(
                "Final rejected draft cannot be modified. Start a new cycle instead.",
                "FINAL_REJECTED_IMMUTABLE");
        }

        if (draft.DraftStatus is TransportCompanyDraftStatus.Approved)
        {
            return DraftOperationResult<TransportCompanyFoundationDraftViewDto>.Conflict(
                "Foundation is already approved.",
                "FOUNDATION_ALREADY_APPROVED");
        }

        if (draft.EditVersion != request.ExpectedEditVersion)
        {
            return DraftOperationResult<TransportCompanyFoundationDraftViewDto>.Conflict(
                $"Concurrency conflict: expected edit version {request.ExpectedEditVersion} does not match current version {draft.EditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        if (request.CompanyNameAr is not null) draft.CompanyNameAr = request.CompanyNameAr.Trim();
        if (request.CompanyNameEn is not null) draft.CompanyNameEn = request.CompanyNameEn.Trim();
        if (request.LegalFormId.HasValue) draft.LegalFormId = request.LegalFormId;
        if (request.CommercialRegistrationNumber is not null) draft.CommercialRegistrationNumber = request.CommercialRegistrationNumber.Trim();
        if (request.CommercialRegistrationExpiryDate.HasValue) draft.CommercialRegistrationExpiryDate = request.CommercialRegistrationExpiryDate;
        if (request.TaxNumber is not null) draft.TaxNumber = request.TaxNumber.Trim();
        if (request.CommercialRegistrationDocumentId.HasValue) draft.CommercialRegistrationDocumentId = request.CommercialRegistrationDocumentId;

        draft.UpdatedAtUtc = DateTimeOffset.UtcNow;
        draft.EditVersion += 1;

        await dbContext.SaveChangesAsync(cancellationToken);

        await dbContext.Entry(draft).Reference(d => d.LegalForm).LoadAsync(cancellationToken);
        await dbContext.Entry(draft).Reference(d => d.CommercialRegistrationDocument).LoadAsync(cancellationToken);

        return DraftOperationResult<TransportCompanyFoundationDraftViewDto>.Success(BuildView(profile, draft));
    }

    public async Task<DraftOperationResult<TransportCompanyFoundationDraftViewDto>> SubmitFoundationDraftAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var gate = await ValidateGateAsync(userId, cancellationToken);
        if (gate.Error is not null) return gate.Error;

        var profile = gate.Profile!;
        var draft = await dbContext.TransportCompanyFoundationDrafts
            .Include(d => d.LegalForm)
            .Include(d => d.CommercialRegistrationDocument)
            .OrderByDescending(d => d.CycleNumber)
            .FirstOrDefaultAsync(d => d.TransportCompanyProfileId == profile.UserProfileId, cancellationToken);

        if (draft is null)
        {
            return DraftOperationResult<TransportCompanyFoundationDraftViewDto>.NotFound("No foundation draft found.");
        }

        if (draft.DraftStatus is TransportCompanyDraftStatus.Submitted)
        {
            return DraftOperationResult<TransportCompanyFoundationDraftViewDto>.Conflict(
                "Foundation draft is already submitted.",
                "ALREADY_SUBMITTED");
        }

        if (draft.DraftStatus is TransportCompanyDraftStatus.Approved)
        {
            return DraftOperationResult<TransportCompanyFoundationDraftViewDto>.Conflict(
                "Foundation is already approved.",
                "FOUNDATION_ALREADY_APPROVED");
        }

        if (draft.DraftStatus is TransportCompanyDraftStatus.FinalRejected)
        {
            return DraftOperationResult<TransportCompanyFoundationDraftViewDto>.Conflict(
                "Final rejected draft cannot be submitted. Start a new cycle instead.",
                "FINAL_REJECTED_IMMUTABLE");
        }

        var errors = DraftReadinessValidator.ValidateFoundationDraftReadiness(draft);
        if (errors.Count > 0)
        {
            return DraftOperationResult<TransportCompanyFoundationDraftViewDto>.BadRequest(
                $"Foundation draft cannot be submitted: {string.Join("; ", errors)}",
                "FOUNDATION_INCOMPLETE");
        }

        var now = DateTimeOffset.UtcNow;
        var submissionNumber = (await dbContext.VerificationRequests
            .Where(r => r.UserProfileId == profile.UserProfileId && r.DraftSubjectType == DraftSubjectType.TransportCompanyFoundation)
            .MaxAsync(r => (int?)r.SubmissionNumber, cancellationToken) ?? 0) + 1;

        var snapshotId = Guid.NewGuid();
        var snapshot = new VerificationSnapshot
        {
            Id = snapshotId,
            UserProfileId = profile.UserProfileId,
            SubmissionNumber = submissionNumber,
            AccountType = UserAccountType.TransportCompany.ToString(),
            DraftSubjectType = DraftSubjectType.TransportCompanyFoundation,
            SnapshotDataPayload = JsonSerializer.Serialize(new
            {
                draft.Id,
                draft.TransportCompanyProfileId,
                draft.CycleNumber,
                draft.EditVersion,
                draft.DraftStatus,
                draft.CompanyNameAr,
                draft.CompanyNameEn,
                draft.CommercialRegistrationNumber,
                draft.CommercialRegistrationExpiryDate,
                draft.TaxNumber,
                draft.LegalFormId,
                draft.CommercialRegistrationDocumentId,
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
            DraftSubjectType = DraftSubjectType.TransportCompanyFoundation,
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
                draft.CompanyNameAr ?? string.Empty,
                string.Empty,
                now,
                DraftSubjectType.TransportCompanyFoundation), cancellationToken);

            if (ingestionResult.Succeeded && ingestionResult.VerificationCaseId.HasValue)
            {
                verificationRequest.IngestionStatus = CaseIngestionStatus.Delivered;
                verificationRequest.IngestionCaseId = ingestionResult.VerificationCaseId.Value;
                verificationRequest.IngestionDeliveredAtUtc = now;
                await dbContext.SaveChangesAsync(cancellationToken);
            }
        }

        return DraftOperationResult<TransportCompanyFoundationDraftViewDto>.Success(BuildView(profile, draft));
    }

    public async Task<DraftOperationResult<TransportCompanyFoundationDraftViewDto>> StartNewFoundationCycleAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var gate = await ValidateGateAsync(userId, cancellationToken);
        if (gate.Error is not null) return gate.Error;

        var profile = gate.Profile!;

        var openDraft = await dbContext.TransportCompanyFoundationDrafts
            .FirstOrDefaultAsync(
                d => d.TransportCompanyProfileId == profile.UserProfileId &&
                     (d.DraftStatus == TransportCompanyDraftStatus.Draft ||
                      d.DraftStatus == TransportCompanyDraftStatus.Submitted ||
                      d.DraftStatus == TransportCompanyDraftStatus.ActionRequired),
                cancellationToken);

        if (openDraft is not null)
        {
            return DraftOperationResult<TransportCompanyFoundationDraftViewDto>.Conflict(
                "An open foundation draft already exists. You cannot start a new cycle while one is pending or under review.",
                "OPEN_DRAFT_EXISTS");
        }

        if (profile.IsFoundationApproved)
        {
            return DraftOperationResult<TransportCompanyFoundationDraftViewDto>.Conflict(
                "Foundation is already approved.",
                "FOUNDATION_ALREADY_APPROVED");
        }

        var maxCycle = await dbContext.TransportCompanyFoundationDrafts
            .Where(d => d.TransportCompanyProfileId == profile.UserProfileId)
            .MaxAsync(d => (int?)d.CycleNumber, cancellationToken) ?? 0;

        var newDraft = new TransportCompanyFoundationDraft
        {
            Id = Guid.NewGuid(),
            TransportCompanyProfileId = profile.UserProfileId,
            CycleNumber = maxCycle + 1,
            EditVersion = 1,
            DraftStatus = TransportCompanyDraftStatus.Draft,
            CompanyNameAr = profile.CompanyNameAr,
            CompanyNameEn = profile.CompanyNameEn,
            LegalFormId = profile.LegalFormId,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };

        dbContext.TransportCompanyFoundationDrafts.Add(newDraft);
        await dbContext.SaveChangesAsync(cancellationToken);

        return DraftOperationResult<TransportCompanyFoundationDraftViewDto>.Success(BuildView(profile, newDraft));
    }

    private async Task<(TransportCompanyProfile? Profile, DraftOperationResult<TransportCompanyFoundationDraftViewDto>? Error)> ValidateGateAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            return (null, DraftOperationResult<TransportCompanyFoundationDraftViewDto>.BadRequest("User ID cannot be empty."));
        }

        var userProfile = await dbContext.UserProfiles
            .Include(p => p.TransportCompanyProfile)
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);

        if (userProfile is null)
        {
            return (null, DraftOperationResult<TransportCompanyFoundationDraftViewDto>.NotFound("User profile not found."));
        }

        if (userProfile.AccountType != UserAccountType.TransportCompany)
        {
            return (null, DraftOperationResult<TransportCompanyFoundationDraftViewDto>.Forbidden(
                "Only TransportCompany accounts may manage transport company foundation drafts.",
                "GATE_1_ACCOUNT_TYPE_MISMATCH"));
        }

        // Strict Gate 1 (TC-D19): Personal identity must be approved before foundation verification lifecycle
        if (!userProfile.IsIdentityApproved)
        {
            return (null, DraftOperationResult<TransportCompanyFoundationDraftViewDto>.Forbidden(
                "Personal identity must be approved before accessing transport company foundation verification.",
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

        return (userProfile.TransportCompanyProfile, null);
    }

    private static TransportCompanyFoundationDraftViewDto BuildView(
        TransportCompanyProfile profile,
        TransportCompanyFoundationDraft draft)
    {
        var errors = DraftReadinessValidator.ValidateFoundationDraftReadiness(draft);
        var canSubmit = errors.Count == 0 &&
                        (draft.DraftStatus == TransportCompanyDraftStatus.Draft ||
                         draft.DraftStatus == TransportCompanyDraftStatus.ActionRequired);

        return new TransportCompanyFoundationDraftViewDto(
            Id: draft.Id,
            TransportCompanyProfileId: draft.TransportCompanyProfileId,
            CycleNumber: draft.CycleNumber,
            EditVersion: draft.EditVersion,
            DraftStatus: draft.DraftStatus,
            CompanyNameAr: draft.CompanyNameAr,
            CompanyNameEn: draft.CompanyNameEn,
            LegalFormId: draft.LegalFormId,
            LegalFormNameAr: draft.LegalForm?.NameAr,
            CommercialRegistrationNumber: draft.CommercialRegistrationNumber,
            CommercialRegistrationExpiryDate: draft.CommercialRegistrationExpiryDate,
            TaxNumber: draft.TaxNumber,
            CommercialRegistrationDocumentId: draft.CommercialRegistrationDocumentId,
            CommercialRegistrationDocumentUrl: draft.CommercialRegistrationDocumentId.HasValue
                ? $"/api/user-management/transport-companies/documents/{draft.CommercialRegistrationDocumentId}/download"
                : null,
            RejectionReason: draft.RejectionReason,
            ActionRequiredNotes: draft.ActionRequiredNotes,
            SubmittedAtUtc: draft.SubmittedAtUtc,
            ReviewedAtUtc: draft.ReviewedAtUtc,
            CreatedAtUtc: draft.CreatedAtUtc,
            UpdatedAtUtc: draft.UpdatedAtUtc,
            CanSubmit: canSubmit,
            MissingRequirements: errors);
    }
}
