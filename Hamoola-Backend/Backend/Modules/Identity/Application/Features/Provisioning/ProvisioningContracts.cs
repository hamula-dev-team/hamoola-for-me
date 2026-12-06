using System.Security.Cryptography;
using System.Text;
using Hamoola.BuildingBlocks.Contracts.Identity;
using Hamoola.Identity.Infrastructure;

namespace Hamoola.Identity.Application;

public interface IProvisioningRequestStore
{
    ValueTask<IAsyncDisposable> AcquireLockAsync(CancellationToken cancellationToken);
    Task<ProvisioningRequestRecord?> FindAsync(Guid provisioningRequestId, CancellationToken cancellationToken = default);
    Task<bool> TryCreateAsync(ProvisioningRequestRecord record, CancellationToken cancellationToken = default);
}

public sealed class ProvisioningRequestRecord
{
    public Guid ProvisioningRequestId { get; init; }
    public Guid RegistrationBindingId { get; init; }
    public byte[] RequestFingerprint { get; init; } = [];
    public string PhoneNumberE164 { get; init; } = string.Empty;
    public Guid IdentityUserId { get; init; }
    public DateTimeOffset CreatedAtUtc { get; init; }
}

public sealed record ProvisioningSecurityKey(byte[] HmacKey);

public interface IPasswordPolicyValidator
{
    Task<bool> ValidateAsync(ApplicationUser user, string password, CancellationToken cancellationToken);
}

public sealed class IdentityPasswordPolicyValidator(
    IEnumerable<Microsoft.AspNetCore.Identity.IPasswordValidator<ApplicationUser>> passwordValidators,
    Microsoft.AspNetCore.Identity.UserManager<ApplicationUser> userManager) : IPasswordPolicyValidator
{
    public async Task<bool> ValidateAsync(
        ApplicationUser user,
        string password,
        CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        foreach (var validator in passwordValidators)
        {
            if (!(await validator.ValidateAsync(userManager, user, password)).Succeeded)
            {
                return false;
            }
        }

        return true;
    }
}

public sealed class IdentityAccountProvisioningService(
    Microsoft.AspNetCore.Identity.UserManager<ApplicationUser> userManager,
    IIdentityPhoneNumberValidator phoneNumberValidator,
    IVerificationProofService verificationProofService,
    IProvisioningRequestStore provisioningRequestStore,
    IPasswordPolicyValidator passwordPolicyValidator,
    ProvisioningSecurityKey securityKey,
    TimeProvider timeProvider) : IIdentityAccountProvisioning
{
    public async Task<IdentityAccountProvisioningResult> ProvisionAsync(
        IdentityAccountProvisioningRequest request,
        CancellationToken cancellationToken)
    {
        if (request.ProvisioningRequestId == Guid.Empty || request.RegistrationBindingId == Guid.Empty ||
            string.IsNullOrWhiteSpace(request.VerificationProof) || string.IsNullOrWhiteSpace(request.Password))
        {
            return Failed(IdentityAccountProvisioningFailure.InvalidRequest);
        }

        var phone = phoneNumberValidator.NormalizePhoneNumber(request.PhoneNumber);
        if (phone is null)
        {
            return Failed(IdentityAccountProvisioningFailure.InvalidPhoneNumber);
        }

        await using var lease = await provisioningRequestStore.AcquireLockAsync(cancellationToken);
        var fingerprint = ComputeFingerprint(request.RegistrationBindingId, phone, request.VerificationProof);
        var existing = await provisioningRequestStore.FindAsync(request.ProvisioningRequestId, cancellationToken);
        if (existing is not null)
        {
            if (existing.RegistrationBindingId != request.RegistrationBindingId ||
                !string.Equals(existing.PhoneNumberE164, phone, StringComparison.Ordinal) ||
                !CryptographicOperations.FixedTimeEquals(existing.RequestFingerprint, fingerprint))
            {
                return Failed(IdentityAccountProvisioningFailure.IdempotencyConflict);
            }

            var existingUser = await userManager.FindByIdAsync(existing.IdentityUserId.ToString());
            if (existingUser is null)
            {
                return Failed(IdentityAccountProvisioningFailure.DependencyUnavailable);
            }

            return await userManager.CheckPasswordAsync(existingUser, request.Password)
                ? new IdentityAccountProvisioningResult(true, IdentityAccountProvisioningFailure.None, existing.IdentityUserId)
                : Failed(IdentityAccountProvisioningFailure.IdempotencyConflict);
        }

        if (!await verificationProofService.ValidateProofAsync(
                request.VerificationProof, request.RegistrationBindingId, phone, cancellationToken))
        {
            return Failed(IdentityAccountProvisioningFailure.VerificationProofInvalid);
        }

        if (!await phoneNumberValidator.IsPhoneNumberAvailableAsync(phone, cancellationToken))
        {
            return Failed(IdentityAccountProvisioningFailure.PhoneNumberAlreadyRegistered);
        }

        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = phone,
            PhoneNumber = phone,
            PhoneNumberConfirmed = true,
            CreatedAt = timeProvider.GetUtcNow().UtcDateTime,
            LockoutEnabled = true
        };
        if (!await passwordPolicyValidator.ValidateAsync(user, request.Password, cancellationToken))
        {
            return Failed(IdentityAccountProvisioningFailure.PasswordRejected);
        }

        var created = await userManager.CreateAsync(user, request.Password);
        if (!created.Succeeded)
        {
            return created.Errors.Any(error => error.Code is "DuplicatePhoneNumber" or "DuplicateUserName")
                ? Failed(IdentityAccountProvisioningFailure.PhoneNumberAlreadyRegistered)
                : Failed(IdentityAccountProvisioningFailure.PasswordRejected);
        }

        if (!await verificationProofService.ConsumeProofAsync(
                request.VerificationProof, request.RegistrationBindingId, phone, cancellationToken))
        {
            await userManager.DeleteAsync(user);
            return Failed(IdentityAccountProvisioningFailure.VerificationProofInvalid);
        }

        var record = new ProvisioningRequestRecord
        {
            ProvisioningRequestId = request.ProvisioningRequestId,
            RegistrationBindingId = request.RegistrationBindingId,
            RequestFingerprint = fingerprint,
            PhoneNumberE164 = phone,
            IdentityUserId = user.Id,
            CreatedAtUtc = timeProvider.GetUtcNow()
        };
        if (!await provisioningRequestStore.TryCreateAsync(record, cancellationToken))
        {
            await userManager.DeleteAsync(user);
            return Failed(IdentityAccountProvisioningFailure.IdempotencyConflict);
        }

        return new IdentityAccountProvisioningResult(true, IdentityAccountProvisioningFailure.None, user.Id);
    }

    private byte[] ComputeFingerprint(Guid bindingId, string phone, string proof) =>
        HMACSHA256.HashData(securityKey.HmacKey,
            Encoding.UTF8.GetBytes($"{bindingId:N}|{phone}|{proof}"));

    private static IdentityAccountProvisioningResult Failed(IdentityAccountProvisioningFailure failure) =>
        new(false, failure);
}
