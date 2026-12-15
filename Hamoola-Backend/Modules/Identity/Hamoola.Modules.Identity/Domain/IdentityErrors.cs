namespace Hamoola.Modules.Identity.Domain;

/// <summary>
/// Deterministic hierarchical keys for the Identity module (<c>Identity.&lt;Feature&gt;.&lt;Endpoint&gt;.&lt;Case&gt;</c>).
/// </summary>
public static class IdentityErrors
{
    public const string PortalsListSuccess = "Identity.Portals.List.Success";

    public const string TermsGetActiveSuccess = "Identity.Terms.GetActive.Success";
    public const string TermsGetActiveInvalidRole = "Identity.Terms.GetActive.InvalidRole";
    public const string TermsGetActiveNotFound = "Identity.Terms.GetActive.NotFound";
}
