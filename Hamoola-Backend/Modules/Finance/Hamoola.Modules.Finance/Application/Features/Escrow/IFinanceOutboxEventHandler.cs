using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Domain.Escrow;
using Microsoft.Extensions.Logging;

namespace Hamoola.Modules.Finance.Application.Features.Escrow;

/// <summary>
/// Internal handler contract dispatched by <c>FinanceSagaAndOutboxWorker</c> for each pending
/// <see cref="FinanceOutboxMessage"/>. Additional modules or notification adapters can register
/// concrete handlers via DI without modifying the polling loop.
/// </summary>
internal interface IFinanceOutboxEventHandler
{
    bool CanHandle(string eventType);
    Task<Result> HandleAsync(FinanceOutboxMessage message, CancellationToken ct = default);
}

/// <summary>
/// Explicit handler for informational Finance escrow lifecycle events emitted by <c>FinanceEscrowGateway</c>
/// and <see cref="EscrowLedgerCompensator"/>. Records structured telemetry until notification fan-out is wired in Phase 8.
/// </summary>
internal sealed class EscrowLifecycleOutboxHandler(
    ILogger<EscrowLifecycleOutboxHandler> logger) : IFinanceOutboxEventHandler
{
    private static readonly HashSet<string> SupportedEvents = new(StringComparer.Ordinal)
    {
        "Finance.EscrowHoldPromotedV1",
        "Finance.EscrowHoldConfirmedV1",
        "Finance.EscrowDispositionCompletedV1",
        "Finance.EscrowCompensationTriggeredV1",
        "Finance.EscrowCompensationCompletedV1",
    };

    public bool CanHandle(string eventType) => SupportedEvents.Contains(eventType);

    public Task<Result> HandleAsync(FinanceOutboxMessage message, CancellationToken ct = default)
    {
        logger.LogInformation(
            "Processed Finance outbox lifecycle event {EventType} ({MessageId}) for {SourceType}/{SourceId}.",
            message.EventType,
            message.MessageId,
            message.SourceOperationType,
            message.SourceOperationId);
        return Task.FromResult(Result.Success());
    }
}
