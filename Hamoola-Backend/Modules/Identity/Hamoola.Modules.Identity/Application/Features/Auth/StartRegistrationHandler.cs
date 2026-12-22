using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Application.Features.Auth;

public sealed record StartRegistrationCommand(
    string PortalCode,
    string FirstName,
    string SecondName,
    string ThirdName,
    string LastName,
    string CountryCode,
    string PhoneNumber,
    Guid TermsVersionId,
    string? PreferredLanguage);

public sealed record StartRegistrationResponse(
    Guid UserId,
    Guid PortalAccountId,
    string PortalCode,
    string Role,
    string CountryCode,
    string PhoneNumber,
    int OtpLength,
    int OtpExpiresInSeconds,
    int ResendCooldownSeconds,
    string DeliveryProvider,
    string? DevPreviewCode);

public sealed class StartRegistrationHandler(
    IRegistrationRepository repository,
    IPhoneNumberValidator phoneValidator,
    OtpChallengeDispatcher otpDispatcher,
    TimeProvider timeProvider)
{
    public async Task<Result<StartRegistrationResponse>> HandleAsync(
        StartRegistrationCommand command,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(command.PortalCode) || command.TermsVersionId == Guid.Empty)
        {
            return Result.Failure<StartRegistrationResponse>(
                DomainError.Validation(IdentityErrors.RegistrationStartInvalidInput));
        }

        var portalDefaults = UserPortalAccount.ResolvePortalDefaults(command.PortalCode);
        if (portalDefaults is null)
        {
            return Result.Failure<StartRegistrationResponse>(
                DomainError.Validation(IdentityErrors.RegistrationStartInvalidPortal));
        }

        var (expectedRole, initialAccountType) = portalDefaults.Value;
        var portalCode = command.PortalCode.Trim().ToUpperInvariant();

        var portal = await repository.GetActiveTransactionalPortalAsync(portalCode, cancellationToken);
        if (portal is null)
        {
            return Result.Failure<StartRegistrationResponse>(
                DomainError.Validation(IdentityErrors.RegistrationStartInvalidPortal));
        }

        if (!User.AreValidNames(command.FirstName, command.SecondName, command.ThirdName, command.LastName))
        {
            return Result.Failure<StartRegistrationResponse>(
                DomainError.Validation(IdentityErrors.RegistrationStartInvalidNames));
        }

        if (!phoneValidator.TryNormalize(command.CountryCode, command.PhoneNumber, out var phone))
        {
            return Result.Failure<StartRegistrationResponse>(
                DomainError.Validation(IdentityErrors.RegistrationStartInvalidPhone));
        }

        var terms = await repository.GetActiveTermsByIdAsync(command.TermsVersionId, cancellationToken);
        if (terms is null || terms.TargetRole != expectedRole)
        {
            return Result.Failure<StartRegistrationResponse>(
                DomainError.Validation(IdentityErrors.RegistrationStartInvalidTerms));
        }

        var now = timeProvider.GetUtcNow();
        var language = User.NormalizeLanguage(command.PreferredLanguage);
        var existingUser = await repository.FindUserByPhoneAsync(phone.CountryCode, phone.PhoneNumber, cancellationToken);

        User targetUser;
        UserPortalAccount? newPortalAccount = null;
        UserTermsAcceptance? newTermsAcceptance = null;
        var isNewUser = false;

        if (existingUser is not null)
        {
            if (existingUser.GlobalStatus == UserGlobalStatus.Banned)
            {
                return Result.Failure<StartRegistrationResponse>(
                    DomainError.Forbidden(IdentityErrors.RegistrationStartAccountBanned));
            }

            if (existingUser.HasPassword && existingUser.IsPhoneVerified)
            {
                var duplicateCode = existingUser.PrimaryRole == expectedRole
                    ? IdentityErrors.RegistrationStartAlreadyRegistered
                    : IdentityErrors.RegistrationStartPhoneBelongsToDifferentRole;

                return Result.Failure<StartRegistrationResponse>(DomainError.Conflict(duplicateCode));
            }

            if (existingUser.PrimaryRole != expectedRole)
            {
                if (existingUser.IsPhoneVerified)
                {
                    return Result.Failure<StartRegistrationResponse>(
                        DomainError.Conflict(IdentityErrors.RegistrationStartPhoneBelongsToDifferentRole));
                }

                var hasActiveOtp = await repository.HasActiveUnverifiedOtpAsync(phone.CountryCode, phone.PhoneNumber, now, cancellationToken);
                if (hasActiveOtp)
                {
                    return Result.Failure<StartRegistrationResponse>(
                        DomainError.Conflict(IdentityErrors.RegistrationStartPendingRegistrationActive));
                }

                await repository.DeleteUnverifiedOrphanUserAsync(existingUser.Id, cancellationToken);
                existingUser = null;
            }
        }

        UserPortalAccount? existingAccount = null;

        if (existingUser is null)
        {
            isNewUser = true;
            targetUser = User.CreateUnverified(
                phone.CountryCode,
                phone.PhoneNumber,
                expectedRole,
                command.FirstName,
                command.SecondName,
                command.ThirdName,
                command.LastName,
                language,
                now);
            newPortalAccount = UserPortalAccount.CreateInitial(targetUser.Id, portalCode, initialAccountType, now);
            newTermsAcceptance = UserTermsAcceptance.Create(targetUser.Id, terms.Id, now);
        }
        else
        {
            targetUser = existingUser;
            targetUser.UpdatePendingProfile(
                command.FirstName,
                command.SecondName,
                command.ThirdName,
                command.LastName,
                language,
                now);

            existingAccount = await repository.GetPortalAccountByUserIdAsync(targetUser.Id, cancellationToken);
            if (existingAccount is null)
            {
                newPortalAccount = UserPortalAccount.CreateInitial(targetUser.Id, portalCode, initialAccountType, now);
            }

            if (!await repository.HasTermsAcceptanceAsync(targetUser.Id, terms.Id, cancellationToken))
            {
                newTermsAcceptance = UserTermsAcceptance.Create(targetUser.Id, terms.Id, now);
            }
        }

        var portalAccountId = (newPortalAccount ?? existingAccount)?.Id
            ?? (await repository.GetPortalAccountByUserIdAsync(targetUser.Id, cancellationToken))!.Id;

        var issueResult = await otpDispatcher.IssueAndSendAsync(
            targetUser.Id,
            portalCode,
            phone.CountryCode,
            phone.PhoneNumber,
            OtpPurpose.Registration,
            language,
            (otp, ct) => repository.SaveRegistrationAndOtpAsync(
                targetUser,
                newPortalAccount,
                newTermsAcceptance,
                otp,
                isNewUser,
                ct),
            cancellationToken);

        if (issueResult.IsFailure)
        {
            return Result.Failure<StartRegistrationResponse>(issueResult.Error);
        }

        var issued = issueResult.Value;
        return Result.Success(new StartRegistrationResponse(
            targetUser.Id,
            portalAccountId,
            portalCode,
            IdentityEnumCodec.ToDatabaseValue(expectedRole),
            phone.CountryCode,
            phone.PhoneNumber,
            issued.Policy.CodeLength,
            issued.Policy.ExpirySeconds,
            issued.Policy.ResendCooldownSeconds,
            issued.Policy.DeliveryProvider,
            issued.DevPreviewCode));
    }
}
