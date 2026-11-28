namespace Hamoola.BuildingBlocks.Contracts.Governance;

/// <summary>
/// Marks an endpoint or controller as accessible while the authenticated user account is in
/// <see cref="AccountStatus.Suspended"/> (restricted to viewing suspension status, submitting appeals, support, and logout).
/// </summary>
[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method, AllowMultiple = false, Inherited = true)]
public sealed class AllowDuringAccountSuspensionAttribute : Attribute;

