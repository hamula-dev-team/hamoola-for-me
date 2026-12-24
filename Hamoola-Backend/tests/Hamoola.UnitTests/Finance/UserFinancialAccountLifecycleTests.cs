using Hamoola.Modules.Finance.Domain.Transfers;
using Xunit;

namespace Hamoola.UnitTests.Finance;

public sealed class UserFinancialAccountLifecycleTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 23, 18, 0, 0, TimeSpan.Zero);
    private static readonly Guid OwnerId = Guid.Parse("20000000-0000-0000-0000-000000000101");
    private static readonly Guid ProviderId = Guid.Parse("80000000-0000-0000-0000-000000000001");
    private static readonly Guid AdminId = Guid.Parse("10000000-0000-0000-0000-000000000001");

    private static UserFinancialAccount CreateSampleAccount(bool supportsTopup = true, bool supportsPayout = true)
    {
        var result = UserFinancialAccount.Create(
            OwnerId,
            ProviderId,
            "YER",
            "BankAccountNumber",
            "حساب الكريمي الرئيسي",
            "أحمد محمد علي الشرعبي",
            "3012345678",
            supportsTopup,
            supportsPayout,
            isDefaultForTopup: true,
            Now);

        Assert.True(result.IsSuccess);
        return result.Value!;
    }

    [Fact]
    public void SetDefaultForPayout_FailsWhilePendingVerification_AndSucceedsAfterVerify()
    {
        var account = CreateSampleAccount();
        Assert.Equal("PendingVerification", account.VerificationStatus);

        var beforeVerify = account.SetDefaultForPayout(true, Now.AddMinutes(1));
        Assert.False(beforeVerify.IsSuccess);
        Assert.Equal("Finance.Accounts.NotVerifiedForDefaultPayout", beforeVerify.Error!.Code);

        account.Verify(AdminId, Now.AddMinutes(2));
        Assert.Equal("Verified", account.VerificationStatus);
        Assert.Equal(AdminId, account.VerifiedByFinanceAdminUserId);

        var afterVerify = account.SetDefaultForPayout(true, Now.AddMinutes(3));
        Assert.True(afterVerify.IsSuccess);
        Assert.True(account.IsDefaultForPayout);
    }

    [Fact]
    public void Reject_RequiresReason_AndClearsDefaultForPayout()
    {
        var account = CreateSampleAccount();
        account.Verify(AdminId, Now.AddMinutes(1));
        Assert.True(account.SetDefaultForPayout(true, Now.AddMinutes(2)).IsSuccess);

        var emptyReject = account.Reject(AdminId, "   ", Now.AddMinutes(3));
        Assert.False(emptyReject.IsSuccess);
        Assert.Equal("Finance.Accounts.RejectionReasonRequired", emptyReject.Error!.Code);

        var validReject = account.Reject(AdminId, "اسم صاحب الحساب غير مطابق للهوية", Now.AddMinutes(4));
        Assert.True(validReject.IsSuccess);
        Assert.Equal("Rejected", account.VerificationStatus);
        Assert.Equal("اسم صاحب الحساب غير مطابق للهوية", account.RejectionReason);
        Assert.False(account.IsDefaultForPayout);
    }

    [Fact]
    public void UpdateProfile_UpdatesAliasAndFlags_PreservesImmutableCoordinates_AndClearsDisabledDefaults()
    {
        var account = CreateSampleAccount();
        account.Verify(AdminId, Now.AddMinutes(1));
        Assert.True(account.SetDefaultForPayout(true, Now.AddMinutes(2)).IsSuccess);

        var noCaps = account.UpdateProfile("حساب جديد", supportsTopup: false, supportsPayout: false, Now.AddMinutes(3));
        Assert.False(noCaps.IsSuccess);
        Assert.Equal("Finance.Accounts.CapabilityRequired", noCaps.Error!.Code);

        var topupOnly = account.UpdateProfile("حساب الشحن فقط", supportsTopup: true, supportsPayout: false, Now.AddMinutes(4));
        Assert.True(topupOnly.IsSuccess);
        Assert.Equal("حساب الشحن فقط", account.AccountAliasName);
        Assert.Equal("3012345678", account.AccountNumberOrIdentifier);
        Assert.True(account.IsDefaultForTopup);
        Assert.False(account.IsDefaultForPayout);
    }

    [Fact]
    public void Deactivate_MarksInactive_AndClearsBothDefaults()
    {
        var account = CreateSampleAccount();
        account.Verify(AdminId, Now.AddMinutes(1));
        Assert.True(account.SetDefaultForPayout(true, Now.AddMinutes(2)).IsSuccess);

        account.Deactivate(Now.AddMinutes(5));

        Assert.False(account.IsActive);
        Assert.False(account.IsDefaultForTopup);
        Assert.False(account.IsDefaultForPayout);
    }

    [Fact]
    public void Disable_ClearsDefaults_AndRequiresReason_ThenReopenResetsToPending()
    {
        var account = CreateSampleAccount();
        account.Verify(AdminId, Now.AddMinutes(1), "DocumentProof", "Matched bank screenshot", coolingOffHours: 24);
        Assert.True(account.SetDefaultForPayout(true, Now.AddMinutes(2)).IsSuccess);
        Assert.Equal(Now.AddMinutes(1).AddHours(24), account.PayoutEligibleAfterUtc);

        var shortReason = account.Disable(AdminId, "no", Now.AddMinutes(3));
        Assert.False(shortReason.IsSuccess);
        Assert.Equal("Finance.Accounts.DisableReasonRequired", shortReason.Error!.Code);

        var disabled = account.Disable(AdminId, "اشتباه تكرار رقم الحساب", Now.AddMinutes(4));
        Assert.True(disabled.IsSuccess);
        Assert.Equal("Disabled", account.VerificationStatus);
        Assert.False(account.IsDefaultForTopup);
        Assert.False(account.IsDefaultForPayout);
        Assert.Null(account.PayoutEligibleAfterUtc);

        var reopened = account.ReopenForReview(AdminId, Now.AddMinutes(5), "proof.png", "BankAppScreenshot", "Company");
        Assert.True(reopened.IsSuccess);
        Assert.Equal("PendingVerification", account.VerificationStatus);
        Assert.Equal("Company", account.OwnershipRelation);
        Assert.Null(account.DisableReason);
    }

    [Fact]
    public void Create_RejectsInvalidOwnershipRelation_OrMissingProofTypeWhenKeyProvided()
    {
        var badRelation = UserFinancialAccount.Create(
            OwnerId, ProviderId, "YER", "BankAccountNumber", null,
            "مؤسسة الأمل للتجارة", "3012345678", true, true, true, Now,
            ownershipRelation: "AuthorizedRepresentative");
        Assert.False(badRelation.IsSuccess);
        Assert.Equal("Finance.Accounts.InvalidOwnershipRelation", badRelation.Error!.Code);

        var missingType = UserFinancialAccount.Create(
            OwnerId, ProviderId, "YER", "BankAccountNumber", null,
            "مؤسسة الأمل للتجارة", "3012345678", true, true, true, Now,
            proofAttachmentKey: "proof.png", proofDocumentType: null);
        Assert.False(missingType.IsSuccess);
        Assert.Equal("Finance.Accounts.ProofDocumentTypeRequired", missingType.Error!.Code);
    }
}
