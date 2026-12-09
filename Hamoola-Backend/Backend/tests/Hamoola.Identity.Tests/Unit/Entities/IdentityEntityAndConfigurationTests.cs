using Hamoola.Identity.Domain.Entities;
using Hamoola.Identity.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;
using Xunit;

namespace Hamoola.Identity.Tests.Unit.Entities;

public class IdentityEntityAndConfigurationTests
{
    private static ApplicationIdentityDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<ApplicationIdentityDbContext>()
            .UseNpgsql("Host=localhost;Database=HamoolaTestIdentity;Username=postgres;Password=postgres")
            .Options;

        return new ApplicationIdentityDbContext(options);
    }

    [Fact]
    public void OtpChallenge_DefaultValues_ShouldBeCorrect()
    {
        var entity = new OtpChallenge();

        Assert.Equal(Guid.Empty, entity.Id);
        Assert.Equal(string.Empty, entity.PhoneNumber);
        Assert.Equal(string.Empty, entity.CodeHash);
        Assert.Equal(0, entity.AttemptCount);
        Assert.False(entity.IsConsumed);
        Assert.Null(entity.ConsumedAtUtc);
    }

    [Fact]
    public void PhoneLockout_DefaultValues_ShouldBeCorrect()
    {
        var entity = new PhoneLockout();

        Assert.Equal(string.Empty, entity.PhoneNumber);
        Assert.Equal(1, entity.LockoutLevel);
    }

    [Fact]
    public void VerificationProof_DefaultValues_ShouldBeCorrect()
    {
        var entity = new VerificationProof();

        Assert.Equal(Guid.Empty, entity.Id);
        Assert.Equal(Guid.Empty, entity.RegistrationBindingId);
        Assert.Equal(string.Empty, entity.PhoneNumberE164);
        Assert.Null(entity.EncryptedProof);
        Assert.Equal(string.Empty, entity.ProofDigest);
        Assert.Equal(string.Empty, entity.KeyVersion);
        Assert.False(entity.IsConsumed);
        Assert.Null(entity.ConsumedAtUtc);
    }

    [Fact]
    public void ProvisioningRequest_DefaultValues_ShouldBeCorrect()
    {
        var entity = new ProvisioningRequest();

        Assert.Equal(Guid.Empty, entity.ProvisioningRequestId);
        Assert.Equal(Guid.Empty, entity.RegistrationBindingId);
        Assert.Equal(Guid.Empty, entity.IdentityUserId);
        Assert.Empty(entity.RequestFingerprint);
        Assert.Equal(string.Empty, entity.PhoneNumberE164);
    }

    [Fact]
    public void UserSession_DefaultValues_ShouldBeCorrect()
    {
        var entity = new UserSession();

        Assert.Equal(Guid.Empty, entity.Id);
        Assert.Equal(Guid.Empty, entity.UserId);
        Assert.Equal(string.Empty, entity.DeviceId);
        Assert.True(entity.IsActive);
        Assert.Null(entity.RevokedAtUtc);
        Assert.NotNull(entity.RefreshTokens);
        Assert.Empty(entity.RefreshTokens);
    }

    [Fact]
    public void RefreshToken_DefaultValues_ShouldBeCorrect()
    {
        var entity = new RefreshToken();

        Assert.Equal(Guid.Empty, entity.Id);
        Assert.Equal(Guid.Empty, entity.SessionId);
        Assert.Empty(entity.TokenHash);
        Assert.Equal(Guid.Empty, entity.TokenFamilyId);
        Assert.Null(entity.ReplacedByTokenId);
        Assert.False(entity.IsRevoked);
        Assert.Null(entity.RevokedAtUtc);
    }

    [Fact]
    public void DbContext_ModelConfiguration_ShouldHaveCorrectSchemaAndTables()
    {
        using var context = CreateDbContext();
        var model = context.Model;

        var otpType = model.FindEntityType(typeof(OtpChallenge));
        Assert.NotNull(otpType);
        Assert.Equal("identity", otpType.GetSchema());
        Assert.Equal("otp_challenges", otpType.GetTableName());

        var lockoutType = model.FindEntityType(typeof(PhoneLockout));
        Assert.NotNull(lockoutType);
        Assert.Equal("identity", lockoutType.GetSchema());
        Assert.Equal("phone_lockouts", lockoutType.GetTableName());

        var proofType = model.FindEntityType(typeof(VerificationProof));
        Assert.NotNull(proofType);
        Assert.Equal("identity", proofType.GetSchema());
        Assert.Equal("verification_proofs", proofType.GetTableName());

        var provType = model.FindEntityType(typeof(ProvisioningRequest));
        Assert.NotNull(provType);
        Assert.Equal("identity", provType.GetSchema());
        Assert.Equal("provisioning_requests", provType.GetTableName());

        var sessionType = model.FindEntityType(typeof(UserSession));
        Assert.NotNull(sessionType);
        Assert.Equal("identity", sessionType.GetSchema());
        Assert.Equal("user_sessions", sessionType.GetTableName());

        var tokenType = model.FindEntityType(typeof(RefreshToken));
        Assert.NotNull(tokenType);
        Assert.Equal("identity", tokenType.GetSchema());
        Assert.Equal("refresh_tokens", tokenType.GetTableName());
    }

    [Fact]
    public void DbContext_ModelConfiguration_ShouldHaveCorrectPrimaryKeys()
    {
        using var context = CreateDbContext();
        var model = context.Model;

        var otpKey = model.FindEntityType(typeof(OtpChallenge))?.FindPrimaryKey();
        Assert.NotNull(otpKey);
        Assert.Single(otpKey.Properties);
        Assert.Equal(nameof(OtpChallenge.Id), otpKey.Properties[0].Name);

        var lockoutKey = model.FindEntityType(typeof(PhoneLockout))?.FindPrimaryKey();
        Assert.NotNull(lockoutKey);
        Assert.Single(lockoutKey.Properties);
        Assert.Equal(nameof(PhoneLockout.PhoneNumber), lockoutKey.Properties[0].Name);

        var proofKey = model.FindEntityType(typeof(VerificationProof))?.FindPrimaryKey();
        Assert.NotNull(proofKey);
        Assert.Single(proofKey.Properties);
        Assert.Equal(nameof(VerificationProof.Id), proofKey.Properties[0].Name);

        var provKey = model.FindEntityType(typeof(ProvisioningRequest))?.FindPrimaryKey();
        Assert.NotNull(provKey);
        Assert.Single(provKey.Properties);
        Assert.Equal(nameof(ProvisioningRequest.ProvisioningRequestId), provKey.Properties[0].Name);

        var sessionKey = model.FindEntityType(typeof(UserSession))?.FindPrimaryKey();
        Assert.NotNull(sessionKey);
        Assert.Single(sessionKey.Properties);
        Assert.Equal(nameof(UserSession.Id), sessionKey.Properties[0].Name);

        var tokenKey = model.FindEntityType(typeof(RefreshToken))?.FindPrimaryKey();
        Assert.NotNull(tokenKey);
        Assert.Single(tokenKey.Properties);
        Assert.Equal(nameof(RefreshToken.Id), tokenKey.Properties[0].Name);
    }

    [Fact]
    public void DbContext_ModelConfiguration_ShouldHaveCorrectUniqueIndexes()
    {
        using var context = CreateDbContext();
        var model = context.Model;

        // verification_proofs: registration_binding_id UNIQUE
        var proofType = model.FindEntityType(typeof(VerificationProof));
        Assert.NotNull(proofType);
        var proofBindingIndex = proofType.GetIndexes()
            .FirstOrDefault(idx => idx.Properties.Any(p => p.Name == nameof(VerificationProof.RegistrationBindingId)));
        Assert.NotNull(proofBindingIndex);
        Assert.True(proofBindingIndex.IsUnique);

        // provisioning_requests: registration_binding_id UNIQUE
        var provType = model.FindEntityType(typeof(ProvisioningRequest));
        Assert.NotNull(provType);
        var provBindingIndex = provType.GetIndexes()
            .FirstOrDefault(idx => idx.Properties.Any(p => p.Name == nameof(ProvisioningRequest.RegistrationBindingId)));
        Assert.NotNull(provBindingIndex);
        Assert.True(provBindingIndex.IsUnique);

        // refresh_tokens: token_hash UNIQUE
        var tokenType = model.FindEntityType(typeof(RefreshToken));
        Assert.NotNull(tokenType);
        var tokenHashIndex = tokenType.GetIndexes()
            .FirstOrDefault(idx => idx.Properties.Any(p => p.Name == nameof(RefreshToken.TokenHash)));
        Assert.NotNull(tokenHashIndex);
        Assert.True(tokenHashIndex.IsUnique);
    }

    [Fact]
    public void DbContext_ModelConfiguration_ShouldHaveForeignKeysToAspNetUsersAndSessions()
    {
        using var context = CreateDbContext();
        var model = context.Model;

        // ProvisioningRequest -> ApplicationUser (IdentityUserId)
        var provType = model.FindEntityType(typeof(ProvisioningRequest));
        Assert.NotNull(provType);
        var provFk = provType.GetForeignKeys()
            .FirstOrDefault(fk => fk.PrincipalEntityType.ClrType == typeof(ApplicationUser));
        Assert.NotNull(provFk);
        Assert.Equal(nameof(ProvisioningRequest.IdentityUserId), provFk.Properties[0].Name);
        Assert.Equal(DeleteBehavior.Cascade, provFk.DeleteBehavior);

        // UserSession -> ApplicationUser (UserId)
        var sessionType = model.FindEntityType(typeof(UserSession));
        Assert.NotNull(sessionType);
        var sessionFk = sessionType.GetForeignKeys()
            .FirstOrDefault(fk => fk.PrincipalEntityType.ClrType == typeof(ApplicationUser));
        Assert.NotNull(sessionFk);
        Assert.Equal(nameof(UserSession.UserId), sessionFk.Properties[0].Name);
        Assert.Equal(DeleteBehavior.Cascade, sessionFk.DeleteBehavior);

        // RefreshToken -> UserSession (SessionId)
        var tokenType = model.FindEntityType(typeof(RefreshToken));
        Assert.NotNull(tokenType);
        var tokenFk = tokenType.GetForeignKeys()
            .FirstOrDefault(fk => fk.PrincipalEntityType.ClrType == typeof(UserSession));
        Assert.NotNull(tokenFk);
        Assert.Equal(nameof(RefreshToken.SessionId), tokenFk.Properties[0].Name);
        Assert.Equal(DeleteBehavior.Cascade, tokenFk.DeleteBehavior);
    }

    [Fact]
    public void AdditionalEntities_DefaultValues_ShouldBeCorrect()
    {
        var otpSendLog = new OtpSendLog();
        Assert.Equal(Guid.Empty, otpSendLog.Id);
        Assert.Equal(string.Empty, otpSendLog.PhoneNumber);

        var recovery = new PasswordRecovery();
        Assert.Equal(Guid.Empty, recovery.Id);
        Assert.Null(recovery.UserId);
        Assert.Equal(string.Empty, recovery.PhoneNumber);
        Assert.True(recovery.CanVerifyOtp);
        Assert.Equal(0, recovery.FailedAttempts);
        Assert.False(recovery.IsCompleted);

        var recoverySendLog = new PasswordRecoverySendLog();
        Assert.Equal(Guid.Empty, recoverySendLog.Id);
        Assert.Equal(string.Empty, recoverySendLog.PhoneNumber);
    }

    [Fact]
    public void DbContext_ModelConfiguration_ShouldConfigureAdditionalTablesInIdentitySchema()
    {
        using var context = CreateDbContext();
        var model = context.Model;

        var otpSendLogType = model.FindEntityType(typeof(OtpSendLog));
        Assert.NotNull(otpSendLogType);
        Assert.Equal("otp_send_logs", otpSendLogType.GetTableName());
        Assert.Equal("identity", otpSendLogType.GetSchema());

        var recoveryType = model.FindEntityType(typeof(PasswordRecovery));
        Assert.NotNull(recoveryType);
        Assert.Equal("password_recoveries", recoveryType.GetTableName());
        Assert.Equal("identity", recoveryType.GetSchema());

        var recoverySendLogType = model.FindEntityType(typeof(PasswordRecoverySendLog));
        Assert.NotNull(recoverySendLogType);
        Assert.Equal("password_recovery_send_logs", recoverySendLogType.GetTableName());
        Assert.Equal("identity", recoverySendLogType.GetSchema());
    }

    [Fact]
    public void DbContext_ModelConfiguration_ShouldConfigureCand002TrustedDevicesAndSessions()
    {
        using var context = CreateDbContext();
        var model = context.GetService<IDesignTimeModel>().Model;

        var sessionType = model.FindEntityType(typeof(UserSession));
        Assert.NotNull(sessionType);
        Assert.NotNull(sessionType.FindProperty(nameof(UserSession.TrustedDeviceId)));
        Assert.NotNull(sessionType.FindProperty(nameof(UserSession.ApplicationScope)));
        Assert.NotNull(sessionType.FindProperty(nameof(UserSession.ClientChannel)));
        Assert.NotNull(sessionType.FindProperty(nameof(UserSession.MaxSessionExpiresAtUtc)));
        Assert.NotNull(sessionType.FindProperty(nameof(UserSession.RevokeReasonCode)));
        Assert.NotNull(sessionType.FindProperty(nameof(UserSession.ReplacedByDeviceName)));
        Assert.NotNull(sessionType.FindProperty(nameof(UserSession.ReplacedAtUtc)));

        var sessionSingleActiveIdx = sessionType.GetIndexes()
            .FirstOrDefault(i => i.GetDatabaseName() == "ux_user_sessions_user_application_scope_single_active_external");
        Assert.NotNull(sessionSingleActiveIdx);
        Assert.True(sessionSingleActiveIdx.IsUnique);
        Assert.Equal(4, sessionType.GetCheckConstraints().Count());

        var trustedDeviceType = model.FindEntityType(typeof(TrustedDevice));
        Assert.NotNull(trustedDeviceType);
        Assert.Equal("trusted_devices", trustedDeviceType.GetTableName());
        Assert.Equal("identity", trustedDeviceType.GetSchema());
        Assert.Contains(trustedDeviceType.GetIndexes(), i => i.GetDatabaseName() == "ux_trusted_devices_user_device_uuid_active" && i.IsUnique);
        Assert.Contains(trustedDeviceType.GetIndexes(), i => i.GetDatabaseName() == "ux_trusted_devices_user_single_primary" && i.IsUnique);
        Assert.Contains(trustedDeviceType.GetIndexes(), i => i.GetDatabaseName() == "ix_trusted_devices_user_id" && !i.IsUnique);
        Assert.Equal(4, trustedDeviceType.GetCheckConstraints().Count());

        var challengeType = model.FindEntityType(typeof(DeviceVerificationChallenge));
        Assert.NotNull(challengeType);
        Assert.Equal("device_verification_challenges", challengeType.GetTableName());
        Assert.Equal("identity", challengeType.GetSchema());
        Assert.Contains(challengeType.GetIndexes(), i => i.GetDatabaseName() == "ux_device_verification_challenges_active_context" && i.IsUnique);
        Assert.Equal(DeleteBehavior.Cascade, challengeType.GetForeignKeys().Single(f => f.PrincipalEntityType.ClrType == typeof(ApplicationUser)).DeleteBehavior);
        Assert.Equal(DeleteBehavior.Restrict, challengeType.GetForeignKeys().Single(f => f.PrincipalEntityType.ClrType == typeof(TrustedDevice)).DeleteBehavior);
        Assert.Equal(DeleteBehavior.Restrict, challengeType.GetForeignKeys().Single(f => f.PrincipalEntityType.ClrType == typeof(UserSession)).DeleteBehavior);

        var sendLogType = model.FindEntityType(typeof(DeviceOtpSendLog));
        Assert.NotNull(sendLogType);
        Assert.Equal("device_otp_send_logs", sendLogType.GetTableName());
        Assert.Equal("identity", sendLogType.GetSchema());
        Assert.Equal(DeleteBehavior.Restrict, sendLogType.GetForeignKeys().Single(f => f.PrincipalEntityType.ClrType == typeof(DeviceVerificationChallenge)).DeleteBehavior);

        var restrictedType = model.FindEntityType(typeof(RestrictedAccessRecord));
        Assert.NotNull(restrictedType);
        Assert.Equal("restricted_access_records", restrictedType.GetTableName());
        Assert.Equal("identity", restrictedType.GetSchema());
        Assert.Contains(restrictedType.GetIndexes(), i => i.GetDatabaseName() == "ux_restricted_access_records_user_application_scope_active" && i.IsUnique);
        Assert.Equal(DeleteBehavior.Restrict, restrictedType.GetForeignKeys().Single(f => f.PrincipalEntityType.ClrType == typeof(ApplicationUser)).DeleteBehavior);
        Assert.Equal(DeleteBehavior.Restrict, restrictedType.GetForeignKeys().Single(f => f.PrincipalEntityType.ClrType == typeof(TrustedDevice)).DeleteBehavior);
        Assert.Equal(DeleteBehavior.Restrict, restrictedType.GetForeignKeys().Single(f => f.PrincipalEntityType.ClrType == typeof(RestrictedAccessRecord)).DeleteBehavior);
    }
}

