using Hamoola.BuildingBlocks.Finance;
using Hamoola.BuildingBlocks.Results;
using Microsoft.Extensions.Logging;

namespace Hamoola.Modules.Marketplace.Application.Features.Eligibility;

/// <summary>
/// Single Fail-Closed operational security deposit eligibility guard shared by bidding and awarding flows.
/// Consumes Finance's unified eligibility decision without duplicating balance, policy, or grace calculations.
/// </summary>
internal static class SecurityDepositEligibilityGuard
{
    public const string DepositRequiredErrorCode = "Marketplace.Eligibility.SecurityDepositRequired";
    public const string ShortfallErrorCode = "Marketplace.Eligibility.SecurityDepositShortfall";
    public const string CheckUnavailableErrorCode = "Marketplace.Eligibility.SecurityDepositCheckUnavailable";
    public const string NeutralProviderUnavailableErrorCode = "Marketplace.Awards.ProviderTemporarilyUnavailable";

    public static async Task<DomainError?> CheckProviderEligibilityAsync(
        ISecurityDepositEligibilityReader securityDepositReader,
        Guid providerAccountId,
        string? providerRoleCode,
        string currencyCode,
        DateTimeOffset nowUtc,
        bool isShipperFacingAction,
        ILogger? logger,
        CancellationToken ct)
    {
        SecurityDepositEligibilityDecisionDto? decision;
        try
        {
            decision = await securityDepositReader.EvaluateEligibilityAsync(
                providerAccountId,
                providerRoleCode,
                currencyCode,
                nowUtc,
                ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger?.LogError(
                ex,
                "SECURITY_DEPOSIT_ELIGIBILITY_CHECK_FAILED: ProviderAccountId={ProviderAccountId}, Role={Role}, Currency={Currency}, ShipperFacing={ShipperFacing}",
                providerAccountId,
                providerRoleCode,
                currencyCode,
                isShipperFacingAction);

            return isShipperFacingAction
                ? new DomainError(NeutralProviderUnavailableErrorCode, ErrorKind.Conflict)
                : new DomainError(CheckUnavailableErrorCode, ErrorKind.ServiceUnavailable);
        }

        if (decision is null)
        {
            logger?.LogError(
                "SECURITY_DEPOSIT_ELIGIBILITY_NULL_DECISION: ProviderAccountId={ProviderAccountId}, Role={Role}, Currency={Currency}, ShipperFacing={ShipperFacing}",
                providerAccountId,
                providerRoleCode,
                currencyCode,
                isShipperFacingAction);

            return isShipperFacingAction
                ? new DomainError(NeutralProviderUnavailableErrorCode, ErrorKind.Conflict)
                : new DomainError(CheckUnavailableErrorCode, ErrorKind.ServiceUnavailable);
        }

        if (decision.IsEligible)
        {
            return null;
        }

        if (isShipperFacingAction)
        {
            return new DomainError(NeutralProviderUnavailableErrorCode, ErrorKind.Conflict);
        }

        return decision.BlockReasonCode switch
        {
            SecurityDepositEligibilityBlockReasons.DepositRequired =>
                new DomainError(DepositRequiredErrorCode, ErrorKind.Conflict),
            SecurityDepositEligibilityBlockReasons.ReplenishmentOverdue =>
                new DomainError(ShortfallErrorCode, ErrorKind.Conflict),
            _ => new DomainError(CheckUnavailableErrorCode, ErrorKind.ServiceUnavailable),
        };
    }
}
