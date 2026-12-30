using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;

namespace Hamoola.Modules.Identity.Infrastructure.Services;

/// <summary>
/// Executes a live Android SMS Gateway test dispatch using the current saved policy/options regardless of the active OTP provider toggle.
/// </summary>
internal sealed class SmsGatewayTestService(
    IOtpPolicyProvider policyProvider,
    CompositeOtpDeliverySender deliverySender) : ISmsGatewayTestService
{
    private const string DefaultTestMessage = "Hamoola SMS Gateway connectivity test.";

    public async Task<Result<SmsGatewayTestResult>> SendTestSmsAsync(
        string phoneNumber,
        string? message,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(phoneNumber))
        {
            return Result.Failure<SmsGatewayTestResult>(
                DomainError.Validation("Staff.SystemSettings.SmsGatewayTest.InvalidPhone"));
        }

        var policy = await policyProvider.GetPolicyAsync(cancellationToken);
        var smsText = string.IsNullOrWhiteSpace(message)
            ? DefaultTestMessage
            : message.Trim();

        var outcome = await deliverySender.DispatchViaAndroidGatewayAsync(
            phoneNumber.Trim(),
            smsText,
            policy.GatewayBaseUrl,
            policy.GatewayUsername,
            policy.GatewayPassword,
            policy.GatewayDeviceId,
            policy.GatewayTimeoutSeconds,
            cancellationToken);

        if (outcome.Delivered)
        {
            return Result.Success(new SmsGatewayTestResult(
                Delivered: true,
                Provider: OtpDeliveryProviderNames.AndroidSmsGateway,
                Endpoint: outcome.Endpoint,
                Detail: outcome.Detail));
        }

        var error = outcome.IsMissingConfig
            ? DomainError.Validation("Staff.SystemSettings.SmsGatewayTest.MissingConfig", outcome.Detail)
            : DomainError.ServiceUnavailable("Staff.SystemSettings.SmsGatewayTest.Failed", outcome.Detail);

        return Result.Failure<SmsGatewayTestResult>(error);
    }
}
