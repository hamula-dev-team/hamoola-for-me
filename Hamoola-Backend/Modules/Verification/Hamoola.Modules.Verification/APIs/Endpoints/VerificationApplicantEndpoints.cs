using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Security;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Modules.Verification.Application.Abstractions;
using Hamoola.Modules.Verification.Application.Features.AdminQueue;
using Hamoola.Modules.Verification.Application.Features.Company;
using Hamoola.Modules.Verification.Application.Features.Driver;
using Hamoola.Modules.Verification.Application.Features.Partner;
using Hamoola.Modules.Verification.Application.Features.PersonalId;
using Hamoola.Modules.Verification.Domain;
using Hamoola.Modules.Verification.Resources;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Verification.APIs.Endpoints;

internal static class VerificationApplicantEndpoints
{
    public static void MapVerificationApplicantRoutes(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/verification")
            .WithTags("Verification");

        group.MapGet("/personal-id/me", async (
            ICurrentActorContext actorContext,
            GetMyPersonalIdVerificationHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var userId = actorContext.ActorUserId ?? Guid.Empty;
            var portalAccountId = actorContext.AccountId ?? Guid.Empty;
            var result = await handler.HandleAsync(userId, portalAccountId, cancellationToken);
            return result.ToHttpResult(VerificationErrors.PersonalIdGetMeSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Gets the caller's latest personal national-ID verification request, lock status, and documents.")
        .RequireAuthorization(HamoolaAuthConstants.PolicyExternalUser);

        group.MapPost("/personal-id/submit", async (
            HttpContext httpContext,
            ICurrentActorContext actorContext,
            IFileStorageService fileStorage,
            IVerificationSubmitRateLimiter rateLimiter,
            SubmitPersonalIdVerificationHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            CancellationToken cancellationToken) =>
        {
            var userId = actorContext.ActorUserId ?? Guid.Empty;
            var portalAccountId = actorContext.AccountId ?? Guid.Empty;

            if (!rateLimiter.TryAcquire(portalAccountId != Guid.Empty ? portalAccountId : userId, out var retryAfter))
            {
                httpContext.Response.Headers.RetryAfter = retryAfter.ToString();
                return DomainError.TooManyRequests(VerificationErrors.SubmitRateLimited)
                    .ToErrorHttpResult(localizer, sharedLocalizer, httpContext);
            }

            if (!httpContext.Request.HasFormContentType)
            {
                return Result
                    .Failure<object>(DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidInput))
                    .ToHttpResult(VerificationErrors.PersonalIdSubmitSuccess, localizer, sharedLocalizer, httpContext);
            }

            var form = await httpContext.Request.ReadFormAsync(cancellationToken);
            if (!DateOnly.TryParse(form["idIssueDate"], out var idIssueDate) ||
                !DateOnly.TryParse(form["idExpiryDate"], out var idExpiryDate) ||
                !DateOnly.TryParse(form["dateOfBirth"], out var dateOfBirth))
            {
                return Result
                    .Failure<object>(DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidDates))
                    .ToHttpResult(VerificationErrors.PersonalIdSubmitSuccess, localizer, sharedLocalizer, httpContext);
            }

            var uploads = new List<UploadedDocumentInput>();
            var maxBytes = fileStorage.MaxFileSizeBytes;
            var formFileMap = new (string FormField, string DocumentType)[]
            {
                ("idFront", "ID_FRONT"),
                ("idBack", "ID_BACK"),
                ("selfieWithId", "SELFIE_WITH_ID")
            };

            foreach (var (formField, docType) in formFileMap)
            {
                var file = form.Files.GetFile(formField);
                if (file is null)
                {
                    continue;
                }

                if (file.Length <= 0 || file.Length > maxBytes)
                {
                    return Result
                        .Failure<object>(DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidDocumentPayload))
                        .ToHttpResult(VerificationErrors.PersonalIdSubmitSuccess, localizer, sharedLocalizer, httpContext);
                }

                var buffer = await ReadBoundedBytesAsync(file, maxBytes, cancellationToken);
                if (buffer is null)
                {
                    return Result
                        .Failure<object>(DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidDocumentPayload))
                        .ToHttpResult(VerificationErrors.PersonalIdSubmitSuccess, localizer, sharedLocalizer, httpContext);
                }

                uploads.Add(new UploadedDocumentInput(docType, file.ContentType ?? string.Empty, buffer));
            }

            var command = new SubmitPersonalIdCommand(
                userId,
                portalAccountId,
                form["firstName"].ToString(),
                form["secondName"].ToString(),
                form["thirdName"].ToString(),
                form["lastName"].ToString(),
                form["nationalityCode"].ToString(),
                form["idNumber"].ToString(),
                form["idIssuingAuthority"].ToString(),
                idIssueDate,
                idExpiryDate,
                form["placeOfBirth"].ToString(),
                dateOfBirth,
                uploads);

            var result = await handler.HandleAsync(command, cancellationToken);
            return result.ToHttpResult(VerificationErrors.PersonalIdSubmitSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Submits or updates personal national-ID verification details and attachments.")
        .RequireAuthorization(HamoolaAuthConstants.PolicyExternalUser)
        .WithMetadata(new Microsoft.AspNetCore.Mvc.RequestSizeLimitAttribute(52_428_800))
        .WithMetadata(new Microsoft.AspNetCore.Mvc.RequestFormLimitsAttribute { MultipartBodyLengthLimit = 52_428_800 })
        .DisableAntiforgery();

        group.MapGet("/requests/{requestId:guid}/documents/{documentType}/content", async (
            Guid requestId,
            string documentType,
            HttpContext httpContext,
            ICurrentActorContext actorContext,
            IAuthorizationService authorizationService,
            GetVerificationDocumentContentHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            CancellationToken cancellationToken) =>
        {
            var purpose = actorContext.TokenPurpose;
            var callerId = actorContext.ActorUserId ?? Guid.Empty;
            var callerPortalAccountId = actorContext.AccountId ?? Guid.Empty;
            var isAdminViewer = string.Equals(purpose, HamoolaAuthConstants.AdminAccessTokenPurpose, StringComparison.Ordinal);
            var isSuperAdmin = false;

            if (isAdminViewer)
            {
                var viewPolicy = $"{HamoolaAuthConstants.AdminPermissionPolicyPrefix}verification.view";
                var authResult = await authorizationService.AuthorizeAsync(httpContext.User, viewPolicy);
                if (!authResult.Succeeded)
                {
                    return DomainError
                        .Forbidden(VerificationErrors.DocumentsGetForbidden)
                        .ToErrorHttpResult(localizer, sharedLocalizer, httpContext);
                }

                isSuperAdmin = (await authorizationService.AuthorizeAsync(
                    httpContext.User,
                    HamoolaAuthConstants.PolicyAdminSuperAdmin)).Succeeded;
            }
            else if (!string.Equals(purpose, HamoolaAuthConstants.AccessTokenPurpose, StringComparison.Ordinal))
            {
                return DomainError.Unauthorized("Common.Auth.Unauthorized")
                    .ToErrorHttpResult(localizer, sharedLocalizer, httpContext);
            }

            var result = await handler.HandleAsync(
                requestId,
                documentType,
                callerId,
                isAdminViewer,
                isSuperAdmin,
                cancellationToken,
                callerPortalAccountId);
            if (result.IsFailure)
            {
                return result.Error.ToErrorHttpResult(localizer, sharedLocalizer, httpContext);
            }

            httpContext.Response.Headers.CacheControl = "no-store";
            return Results.File(result.Value.Content, result.Value.MimeType);
        })
        .WithSummary("Streams protected verification attachment bytes for the owning user or authorized staff.")
        .RequireAuthorization();

        group.MapGet("/documents/{attachmentId:guid}/stream", async (
            Guid attachmentId,
            HttpContext httpContext,
            ICurrentActorContext actorContext,
            IAuthorizationService authorizationService,
            GetVerificationDocumentContentHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            CancellationToken cancellationToken) =>
        {
            var purpose = actorContext.TokenPurpose;
            var callerId = actorContext.ActorUserId ?? Guid.Empty;
            var callerPortalAccountId = actorContext.AccountId ?? Guid.Empty;
            var isAdminViewer = string.Equals(purpose, HamoolaAuthConstants.AdminAccessTokenPurpose, StringComparison.Ordinal);
            var isSuperAdmin = false;

            if (isAdminViewer)
            {
                var viewPolicy = $"{HamoolaAuthConstants.AdminPermissionPolicyPrefix}verification.view";
                var authResult = await authorizationService.AuthorizeAsync(httpContext.User, viewPolicy);
                if (!authResult.Succeeded)
                {
                    return DomainError
                        .Forbidden(VerificationErrors.DocumentsGetForbidden)
                        .ToErrorHttpResult(localizer, sharedLocalizer, httpContext);
                }

                isSuperAdmin = (await authorizationService.AuthorizeAsync(
                    httpContext.User,
                    HamoolaAuthConstants.PolicyAdminSuperAdmin)).Succeeded;
            }
            else if (!string.Equals(purpose, HamoolaAuthConstants.AccessTokenPurpose, StringComparison.Ordinal))
            {
                return DomainError.Unauthorized("Common.Auth.Unauthorized")
                    .ToErrorHttpResult(localizer, sharedLocalizer, httpContext);
            }

            var result = await handler.HandleByIdAsync(
                attachmentId,
                callerId,
                isAdminViewer,
                isSuperAdmin,
                cancellationToken,
                callerPortalAccountId);
            if (result.IsFailure)
            {
                return result.Error.ToErrorHttpResult(localizer, sharedLocalizer, httpContext);
            }

            httpContext.Response.Headers.CacheControl = "no-store";
            return Results.File(result.Value.Content, result.Value.MimeType);
        })
        .WithSummary("Streams protected verification attachment bytes by attachment ID for the owning user or authorized staff.")
        .RequireAuthorization();

        group.MapGet("/company/me", async (
            ICurrentActorContext actorContext,
            GetMyCompanyVerificationHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(
                actorContext.ActorUserId ?? Guid.Empty,
                actorContext.AccountId ?? Guid.Empty,
                cancellationToken);
            return result.ToHttpResult(VerificationErrors.CompanyGetMeSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Gets the caller's latest graduated commercial entity verification status and draft.")
        .RequireAuthorization(HamoolaAuthConstants.PolicyExternalUser);

        group.MapPost("/company/submit", async (
            HttpContext httpContext,
            ICurrentActorContext actorContext,
            IFileStorageService fileStorage,
            IVerificationSubmitRateLimiter rateLimiter,
            SubmitCompanyVerificationHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            CancellationToken cancellationToken) =>
        {
            var rateKey = actorContext.AccountId ?? actorContext.ActorUserId ?? Guid.Empty;
            if (!rateLimiter.TryAcquire(rateKey, out var retryAfter))
            {
                httpContext.Response.Headers.RetryAfter = retryAfter.ToString();
                return DomainError.TooManyRequests(VerificationErrors.SubmitRateLimited)
                    .ToErrorHttpResult(localizer, sharedLocalizer, httpContext);
            }

            if (!httpContext.Request.HasFormContentType)
            {
                return Result
                    .Failure<object>(DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidInput))
                    .ToHttpResult(VerificationErrors.CompanySubmitSuccess, localizer, sharedLocalizer, httpContext);
            }

            var form = await httpContext.Request.ReadFormAsync(cancellationToken);
            if (!DateOnly.TryParse(form["crExpiryDate"], out var crExpiryDate))
            {
                return Result
                    .Failure<object>(DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidDates))
                    .ToHttpResult(VerificationErrors.CompanySubmitSuccess, localizer, sharedLocalizer, httpContext);
            }

            var uploads = await ReadMultipartUploadsAsync(
                form,
                fileStorage.MaxFileSizeBytes,
                [
                    ("crPdf", "CR_PDF"),
                    ("crFront", "CR_FRONT"),
                    ("crBack", "CR_BACK"),
                    ("taxCard", "TAX_CARD"),
                    ("transportLicense", "TRANSPORT_LICENSE")
                ],
                cancellationToken);
            if (uploads is null)
            {
                return Result
                    .Failure<object>(DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidDocumentPayload))
                    .ToHttpResult(VerificationErrors.CompanySubmitSuccess, localizer, sharedLocalizer, httpContext);
            }

            var command = new SubmitCompanyCommand(
                actorContext.ActorUserId ?? Guid.Empty,
                actorContext.AccountId ?? Guid.Empty,
                form["enterpriseName"].ToString(),
                form["commercialRegistrationNumber"].ToString(),
                crExpiryDate,
                uploads);

            var result = await handler.HandleAsync(command, cancellationToken);
            return result.ToHttpResult(VerificationErrors.CompanySubmitSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Submits or updates graduated commercial entity verification for a verified shipper.")
        .RequireAuthorization(HamoolaAuthConstants.PolicyExternalUser)
        .WithMetadata(new Microsoft.AspNetCore.Mvc.RequestSizeLimitAttribute(52_428_800))
        .WithMetadata(new Microsoft.AspNetCore.Mvc.RequestFormLimitsAttribute { MultipartBodyLengthLimit = 52_428_800 })
        .DisableAntiforgery();

        group.MapGet("/driver/me", async (
            ICurrentActorContext actorContext,
            GetMyDriverVerificationHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(
                actorContext.ActorUserId ?? Guid.Empty,
                actorContext.AccountId ?? Guid.Empty,
                cancellationToken);
            return result.ToHttpResult(VerificationErrors.DriverGetMeSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Gets the caller's parallel driver verification status and drafts.")
        .RequireAuthorization(HamoolaAuthConstants.PolicyExternalUser);

        group.MapPost("/driver/submit", async (
            HttpContext httpContext,
            ICurrentActorContext actorContext,
            IFileStorageService fileStorage,
            IVerificationSubmitRateLimiter rateLimiter,
            SubmitDriverVerificationHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            CancellationToken cancellationToken) =>
        {
            var rateKey = actorContext.AccountId ?? actorContext.ActorUserId ?? Guid.Empty;
            if (!rateLimiter.TryAcquire(rateKey, out var retryAfter))
            {
                httpContext.Response.Headers.RetryAfter = retryAfter.ToString();
                return DomainError.TooManyRequests(VerificationErrors.SubmitRateLimited)
                    .ToErrorHttpResult(localizer, sharedLocalizer, httpContext);
            }

            if (!httpContext.Request.HasFormContentType)
            {
                return Result
                    .Failure<object>(DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidInput))
                    .ToHttpResult(VerificationErrors.DriverSubmitSuccess, localizer, sharedLocalizer, httpContext);
            }

            var form = await httpContext.Request.ReadFormAsync(cancellationToken);
            if (!DateOnly.TryParse(form["licenseExpiryDate"], out var licenseExpiryDate))
            {
                return Result
                    .Failure<object>(DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidDates))
                    .ToHttpResult(VerificationErrors.DriverSubmitSuccess, localizer, sharedLocalizer, httpContext);
            }

            PersonalIdUpsertFields? idFields = null;
            if (!string.IsNullOrWhiteSpace(form["idNumber"]))
            {
                if (!DateOnly.TryParse(form["idIssueDate"], out var idIssueDate) ||
                    !DateOnly.TryParse(form["idExpiryDate"], out var idExpiryDate) ||
                    !DateOnly.TryParse(form["dateOfBirth"], out var dateOfBirth))
                {
                    return Result
                        .Failure<object>(DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidDates))
                        .ToHttpResult(VerificationErrors.DriverSubmitSuccess, localizer, sharedLocalizer, httpContext);
                }

                idFields = new PersonalIdUpsertFields(
                    form["firstName"].ToString(),
                    form["secondName"].ToString(),
                    form["thirdName"].ToString(),
                    form["lastName"].ToString(),
                    form["nationalityCode"].ToString(),
                    form["idNumber"].ToString(),
                    form["idIssuingAuthority"].ToString(),
                    idIssueDate,
                    idExpiryDate,
                    form["placeOfBirth"].ToString(),
                    dateOfBirth);
            }

            var uploads = await ReadMultipartUploadsAsync(
                form,
                fileStorage.MaxFileSizeBytes,
                [
                    ("idFront", "ID_FRONT"),
                    ("idBack", "ID_BACK"),
                    ("selfieWithId", "SELFIE_WITH_ID"),
                    ("licenseFront", "LICENSE_FRONT"),
                    ("licenseBack", "LICENSE_BACK"),
                    ("commercialGuarantee", "COMMERCIAL_GUARANTEE")
                ],
                cancellationToken);
            if (uploads is null)
            {
                return Result
                    .Failure<object>(DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidDocumentPayload))
                    .ToHttpResult(VerificationErrors.DriverSubmitSuccess, localizer, sharedLocalizer, httpContext);
            }

            var command = new SubmitDriverCommand(
                actorContext.ActorUserId ?? Guid.Empty,
                actorContext.AccountId ?? Guid.Empty,
                idFields,
                form["driverType"].ToString(),
                form["licenseNumber"].ToString(),
                form["licenseCategory"].ToString(),
                licenseExpiryDate,
                uploads);

            var result = await handler.HandleAsync(command, cancellationToken);
            return result.ToHttpResult(VerificationErrors.DriverSubmitSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Submits or updates parallel driver verification (PERSONAL_ID + DRIVER).")
        .RequireAuthorization(HamoolaAuthConstants.PolicyExternalUser)
        .WithMetadata(new Microsoft.AspNetCore.Mvc.RequestSizeLimitAttribute(52_428_800))
        .WithMetadata(new Microsoft.AspNetCore.Mvc.RequestFormLimitsAttribute { MultipartBodyLengthLimit = 52_428_800 })
        .DisableAntiforgery();

        group.MapGet("/partner/me", async (
            ICurrentActorContext actorContext,
            GetMyPartnerVerificationHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            HttpContext httpContext,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(
                actorContext.ActorUserId ?? Guid.Empty,
                actorContext.AccountId ?? Guid.Empty,
                cancellationToken);
            return result.ToHttpResult(VerificationErrors.PartnerGetMeSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Gets the caller's parallel transport partner verification status and drafts.")
        .RequireAuthorization(HamoolaAuthConstants.PolicyExternalUser);

        group.MapPost("/partner/submit", async (
            HttpContext httpContext,
            ICurrentActorContext actorContext,
            IFileStorageService fileStorage,
            IVerificationSubmitRateLimiter rateLimiter,
            SubmitPartnerVerificationHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            CancellationToken cancellationToken) =>
        {
            var rateKey = actorContext.AccountId ?? actorContext.ActorUserId ?? Guid.Empty;
            if (!rateLimiter.TryAcquire(rateKey, out var retryAfter))
            {
                httpContext.Response.Headers.RetryAfter = retryAfter.ToString();
                return DomainError.TooManyRequests(VerificationErrors.SubmitRateLimited)
                    .ToErrorHttpResult(localizer, sharedLocalizer, httpContext);
            }

            if (!httpContext.Request.HasFormContentType)
            {
                return Result
                    .Failure<object>(DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidInput))
                    .ToHttpResult(VerificationErrors.PartnerSubmitSuccess, localizer, sharedLocalizer, httpContext);
            }

            var form = await httpContext.Request.ReadFormAsync(cancellationToken);
            if (!DateOnly.TryParse(form["crExpiryDate"], out var crExpiryDate) ||
                !DateOnly.TryParse(form["transportLicenseExpiryDate"], out var transportLicenseExpiryDate))
            {
                return Result
                    .Failure<object>(DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidDates))
                    .ToHttpResult(VerificationErrors.PartnerSubmitSuccess, localizer, sharedLocalizer, httpContext);
            }

            PersonalIdUpsertFields? idFields = null;
            if (!string.IsNullOrWhiteSpace(form["idNumber"]))
            {
                if (!DateOnly.TryParse(form["idIssueDate"], out var idIssueDate) ||
                    !DateOnly.TryParse(form["idExpiryDate"], out var idExpiryDate) ||
                    !DateOnly.TryParse(form["dateOfBirth"], out var dateOfBirth))
                {
                    return Result
                        .Failure<object>(DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidDates))
                        .ToHttpResult(VerificationErrors.PartnerSubmitSuccess, localizer, sharedLocalizer, httpContext);
                }

                idFields = new PersonalIdUpsertFields(
                    form["firstName"].ToString(),
                    form["secondName"].ToString(),
                    form["thirdName"].ToString(),
                    form["lastName"].ToString(),
                    form["nationalityCode"].ToString(),
                    form["idNumber"].ToString(),
                    form["idIssuingAuthority"].ToString(),
                    idIssueDate,
                    idExpiryDate,
                    form["placeOfBirth"].ToString(),
                    dateOfBirth);
            }

            var uploads = await ReadMultipartUploadsAsync(
                form,
                fileStorage.MaxFileSizeBytes,
                [
                    ("idFront", "ID_FRONT"),
                    ("idBack", "ID_BACK"),
                    ("selfieWithId", "SELFIE_WITH_ID"),
                    ("crPdf", "CR_PDF"),
                    ("crFront", "CR_FRONT"),
                    ("crBack", "CR_BACK"),
                    ("taxCard", "TAX_CARD"),
                    ("transportLicense", "TRANSPORT_LICENSE")
                ],
                cancellationToken);
            if (uploads is null)
            {
                return Result
                    .Failure<object>(DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidDocumentPayload))
                    .ToHttpResult(VerificationErrors.PartnerSubmitSuccess, localizer, sharedLocalizer, httpContext);
            }

            var command = new SubmitPartnerCommand(
                actorContext.ActorUserId ?? Guid.Empty,
                actorContext.AccountId ?? Guid.Empty,
                idFields,
                form["enterpriseName"].ToString(),
                form["commercialRegistrationNumber"].ToString(),
                crExpiryDate,
                form["transportLicenseNumber"].ToString(),
                transportLicenseExpiryDate,
                uploads);

            var result = await handler.HandleAsync(command, cancellationToken);
            return result.ToHttpResult(VerificationErrors.PartnerSubmitSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Submits or updates parallel transport partner verification (PERSONAL_ID + COMPANY).")
        .RequireAuthorization(HamoolaAuthConstants.PolicyExternalUser)
        .WithMetadata(new Microsoft.AspNetCore.Mvc.RequestSizeLimitAttribute(52_428_800))
        .WithMetadata(new Microsoft.AspNetCore.Mvc.RequestFormLimitsAttribute { MultipartBodyLengthLimit = 52_428_800 })
        .DisableAntiforgery();
    }

    private static async Task<List<UploadedDocumentInput>?> ReadMultipartUploadsAsync(
        IFormCollection form,
        int maxBytes,
        (string FormField, string DocumentType)[] fileMap,
        CancellationToken cancellationToken)
    {
        var uploads = new List<UploadedDocumentInput>();
        foreach (var (formField, docType) in fileMap)
        {
            var file = form.Files.GetFile(formField);
            if (file is null)
            {
                continue;
            }

            if (file.Length <= 0 || file.Length > maxBytes)
            {
                return null;
            }

            var buffer = await ReadBoundedBytesAsync(file, maxBytes, cancellationToken);
            if (buffer is null)
            {
                return null;
            }

            uploads.Add(new UploadedDocumentInput(docType, file.ContentType ?? string.Empty, buffer));
        }

        return uploads;
    }

    private static async Task<byte[]?> ReadBoundedBytesAsync(
        IFormFile file,
        int maxBytes,
        CancellationToken cancellationToken)
    {
        await using var stream = file.OpenReadStream();
        using var ms = new MemoryStream((int)Math.Min(file.Length, maxBytes));
        var buffer = new byte[64 * 1024];
        int totalRead = 0;

        while (true)
        {
            var read = await stream.ReadAsync(buffer, cancellationToken);
            if (read == 0)
            {
                break;
            }

            totalRead += read;
            if (totalRead > maxBytes)
            {
                return null;
            }

            ms.Write(buffer, 0, read);
        }

        return ms.ToArray();
    }
}
