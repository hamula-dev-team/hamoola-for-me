using System.Reflection;

namespace Hamoola.BuildingBlocks.Localization;

/// <summary>
/// Registers an assembly containing embedded JSON localization catalogs (<c>*.ar.json</c> / <c>*.en.json</c>).
/// </summary>
public sealed record LocalizationResourceSource(Assembly Assembly);
