using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Security;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Modules.Verification.Application.Features.AdminQueue;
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
            var result = await handler.HandleAsync(userId, cancellationToken);
            return result.ToHttpResult(VerificationErrors.PersonalIdGetMeSuccess, localizer, sharedLocalizer, httpContext);
        })
        .WithSummary("Gets the caller's latest personal national-ID verification request, lock status, and documents.")
        .RequireAuthorization(HamoolaAuthConstants.PolicyExternalUser);

        group.MapPost("/personal-id/submit", async (
            HttpContext httpContext,
            ICurrentActorContext actorContext,
            IFileStorageService fileStorage,
            SubmitPersonalIdVerificationHandler handler,
            IStringLocalizer<VerificationResource> localizer,
            IStringLocalizer<SharedResource> sharedLocalizer,
            CancellationToken cancellationToken) =>
        {
            var userId = actorContext.ActorUserId ?? Guid.Empty;
            var portalAccountId = actorContext.AccountId ?? Guid.Empty;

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
            var isAdminViewer = string.Equals(purpose, HamoolaAuthConstants.AdminAccessTokenPurpose, StringComparison.Ordinal);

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
            }
            else if (!string.Equals(purpose, HamoolaAuthConstants.AccessTokenPurpose, StringComparison.Ordinal))
            {
                return DomainError.Unauthorized("Common.Auth.Unauthorized")
                    .ToErrorHttpResult(localizer, sharedLocalizer, httpContext);
            }

            var result = await handler.HandleAsync(requestId, documentType, callerId, isAdminViewer, cancellationToken);
            if (result.IsFailure)
            {
                return result.Error.ToErrorHttpResult(localizer, sharedLocalizer, httpContext);
            }

            httpContext.Response.Headers.CacheControl = "no-store";
            return Results.File(result.Value.Content, result.Value.MimeType);
        })
        .WithSummary("Streams protected verification attachment bytes for the owning user or authorized staff.")
        .RequireAuthorization();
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
