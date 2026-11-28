using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Domain.Guards;

/// <summary>
/// Exception thrown when attempting to mutate or delete a terminal (Approved / FinalRejected) draft.
/// </summary>
public sealed class DraftImmutabilityException : InvalidOperationException
{
    public string ErrorCode { get; } = "DRAFT_IMMUTABLE_TERMINAL_STATE";
    public Guid DraftId { get; }
    public int CycleNumber { get; }
    public TransportCompanyDraftStatus DraftStatus { get; }

    public DraftImmutabilityException(Guid draftId, int cycleNumber, TransportCompanyDraftStatus status)
        : base($"Terminal draft {draftId} (cycle {cycleNumber}) in status '{status}' cannot be modified or deleted.")
    {
        DraftId = draftId;
        CycleNumber = cycleNumber;
        DraftStatus = status;
    }
}

/// <summary>
/// Enforces domain-level immutability for Approved (4) and FinalRejected (5) drafts.
/// </summary>
public static class DraftImmutabilityGuard
{
    public static bool IsTerminal(TransportCompanyDraftStatus status) =>
        status is TransportCompanyDraftStatus.Approved or TransportCompanyDraftStatus.FinalRejected;

    public static void EnsureMutable(TransportCompanyDraftStatus status, Guid draftId, int cycleNumber)
    {
        if (IsTerminal(status))
        {
            throw new DraftImmutabilityException(draftId, cycleNumber, status);
        }
    }
}

