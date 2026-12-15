namespace Hamoola.Modules.Identity.Domain.Entities;

/// <summary>
/// Immutable legal acceptance record in <c>identity.user_terms_acceptances</c>.
/// </summary>
public sealed class UserTermsAcceptance
{
    private UserTermsAcceptance() { }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public Guid TermsVersionId { get; private set; }
    public DateTimeOffset AcceptedAt { get; private set; }

    public User? User { get; private set; }
    public TermsVersion? TermsVersion { get; private set; }

    public static UserTermsAcceptance Create(Guid userId, Guid termsVersionId, DateTimeOffset acceptedAt)
    {
        return new UserTermsAcceptance
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            TermsVersionId = termsVersionId,
            AcceptedAt = acceptedAt
        };
    }
}
