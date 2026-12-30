using System.Collections;
using System.Globalization;
using System.Reflection;
using System.Resources;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Administration;
using Hamoola.Modules.Administration.Resources;
using Hamoola.Modules.Execution;
using Hamoola.Modules.Execution.Resources;
using Hamoola.Modules.Finance;
using Hamoola.Modules.Finance.Resources;
using Hamoola.Modules.Marketplace;
using Hamoola.Modules.Marketplace.Resources;
using Hamoola.Modules.Notifications;
using Hamoola.Modules.Notifications.Resources;
using Hamoola.Modules.TransportRequests;
using Hamoola.Modules.TransportRequests.Resources;
using Xunit;

namespace Hamoola.ArchitectureTests;

public sealed class LoadLifecycleArchitectureTests
{
    private static readonly Assembly BuildingBlocksAssembly = typeof(ApiResponse<>).Assembly;
    private static readonly Assembly AdministrationAssembly = typeof(AdministrationModuleExtensions).Assembly;
    private static readonly Assembly TransportRequestsAssembly = typeof(TransportRequestsModuleExtensions).Assembly;
    private static readonly Assembly MarketplaceAssembly = typeof(MarketplaceModuleExtensions).Assembly;
    private static readonly Assembly ExecutionAssembly = typeof(ExecutionModuleExtensions).Assembly;
    private static readonly Assembly FinanceAssembly = typeof(FinanceModuleExtensions).Assembly;
    private static readonly Assembly NotificationsAssembly = typeof(NotificationsModuleExtensions).Assembly;
    private static readonly Assembly ApiAssembly = Assembly.Load("Hamoola.API");

    [Fact]
    public void BuildingBlocks_ReferencedAssemblies_MustNotDependOnModulesOrPersistence()
    {
        var referenced = BuildingBlocksAssembly.GetReferencedAssemblies()
            .Select(a => a.Name ?? string.Empty)
            .ToArray();

        Assert.DoesNotContain(referenced, name => name.StartsWith("Hamoola.Modules.", StringComparison.Ordinal));
        Assert.DoesNotContain(referenced, name => name.StartsWith("Microsoft.EntityFrameworkCore", StringComparison.Ordinal));
        Assert.DoesNotContain(referenced, name => name.StartsWith("Npgsql", StringComparison.Ordinal));
    }

    [Fact]
    public void FeatureModules_MustNotReferenceOtherFeatureModulesDirectly()
    {
        Assembly[] moduleAssemblies =
        [
            AdministrationAssembly,
            TransportRequestsAssembly,
            MarketplaceAssembly,
            ExecutionAssembly,
            FinanceAssembly,
            NotificationsAssembly,
        ];

        foreach (var module in moduleAssemblies)
        {
            var ownName = module.GetName().Name!;
            var referenced = module.GetReferencedAssemblies().Select(a => a.Name ?? string.Empty).ToArray();
            Assert.DoesNotContain(
                referenced,
                name => name.StartsWith("Hamoola.Modules.", StringComparison.Ordinal) && name != ownName);
        }
    }

    [Fact]
    public void ModuleDomains_MustNotDependOnOuterLayersOrPersistence()
    {
        (Assembly Assembly, string RootNs)[] modules =
        [
            (AdministrationAssembly, "Hamoola.Modules.Administration"),
            (TransportRequestsAssembly, "Hamoola.Modules.TransportRequests"),
            (MarketplaceAssembly, "Hamoola.Modules.Marketplace"),
            (ExecutionAssembly, "Hamoola.Modules.Execution"),
            (FinanceAssembly, "Hamoola.Modules.Finance"),
            (NotificationsAssembly, "Hamoola.Modules.Notifications"),
        ];

        foreach (var (assembly, rootNs) in modules)
        {
            var domainTypes = assembly.GetTypes()
                .Where(t => (t.Namespace ?? string.Empty).StartsWith($"{rootNs}.Domain", StringComparison.Ordinal))
                .ToArray();

            Assert.NotEmpty(domainTypes);

            string[] forbiddenPrefixes =
            [
                $"{rootNs}.Application",
                $"{rootNs}.Infrastructure",
                $"{rootNs}.APIs",
                "Microsoft.EntityFrameworkCore",
                "Microsoft.AspNetCore",
                "Npgsql",
            ];

            foreach (var type in domainTypes)
            {
                foreach (var dep in CollectMemberAndParameterTypes(type))
                {
                    var ns = dep.Namespace ?? string.Empty;
                    Assert.False(
                        forbiddenPrefixes.Any(p => ns.StartsWith(p, StringComparison.Ordinal)),
                        $"Domain type '{type.FullName}' must not depend on '{dep.FullName}'.");
                }
            }
        }
    }

    [Fact]
    public void ModuleApplications_MustNotDependOnInfrastructureOrApiTypes()
    {
        (Assembly Assembly, string RootNs)[] modules =
        [
            (AdministrationAssembly, "Hamoola.Modules.Administration"),
            (TransportRequestsAssembly, "Hamoola.Modules.TransportRequests"),
            (MarketplaceAssembly, "Hamoola.Modules.Marketplace"),
            (ExecutionAssembly, "Hamoola.Modules.Execution"),
            (FinanceAssembly, "Hamoola.Modules.Finance"),
            (NotificationsAssembly, "Hamoola.Modules.Notifications"),
        ];

        foreach (var (assembly, rootNs) in modules)
        {
            var appTypes = assembly.GetTypes()
                .Where(t => (t.Namespace ?? string.Empty).StartsWith($"{rootNs}.Application", StringComparison.Ordinal))
                .ToArray();

            Assert.NotEmpty(appTypes);

            string[] forbiddenPrefixes =
            [
                $"{rootNs}.Infrastructure",
                $"{rootNs}.APIs",
                "Microsoft.AspNetCore.Http",
            ];

            foreach (var type in appTypes)
            {
                foreach (var dep in CollectMemberAndParameterTypes(type))
                {
                    var ns = dep.Namespace ?? string.Empty;
                    Assert.False(
                        forbiddenPrefixes.Any(p => ns.StartsWith(p, StringComparison.Ordinal)),
                        $"Application type '{type.FullName}' must not depend on '{dep.FullName}'.");
                }
            }
        }
    }

    [Fact]
    public void ApiCompositionRoot_Types_MustNotDependOnModuleInfrastructureOrDbContexts()
    {
        var apiTypes = ApiAssembly.GetTypes();
        Assert.NotEmpty(apiTypes);

        foreach (var type in apiTypes)
        {
            foreach (var dep in CollectMemberAndParameterTypes(type))
            {
                var ns = dep.Namespace ?? string.Empty;
                Assert.False(
                    ns.Contains(".Infrastructure.Persistence", StringComparison.Ordinal)
                    || dep.Name.EndsWith("DbContext", StringComparison.Ordinal),
                    $"API type '{type.FullName}' must not bypass module encapsulation by referencing '{dep.FullName}'.");
            }
        }
    }

    [Fact]
    public void LocalizationResources_AllModules_MustHaveExactArabicAndEnglishKeyParity()
    {
        AssertResourceParity(typeof(SharedResource));
        AssertResourceParity(typeof(AdministrationResource));
        AssertResourceParity(typeof(TransportRequestsResource));
        AssertResourceParity(typeof(MarketplaceResource));
        AssertResourceParity(typeof(ExecutionResource));
        AssertResourceParity(typeof(FinanceResource));
        AssertResourceParity(typeof(NotificationsResource));
    }

    private static void AssertResourceParity(Type resourceMarkerType)
    {
        var manager = new ResourceManager(resourceMarkerType);
        var defaultSet = manager.GetResourceSet(CultureInfo.InvariantCulture, createIfNotExists: true, tryParents: false);
        var arabicSet = manager.GetResourceSet(new CultureInfo("ar"), createIfNotExists: true, tryParents: false);

        Assert.NotNull(defaultSet);
        Assert.NotNull(arabicSet);

        var enKeys = defaultSet!.Cast<DictionaryEntry>().Select(e => e.Key.ToString()!).OrderBy(k => k).ToArray();
        var arKeys = arabicSet!.Cast<DictionaryEntry>().Select(e => e.Key.ToString()!).OrderBy(k => k).ToArray();

        Assert.NotEmpty(enKeys);
        Assert.Equal(enKeys, arKeys);
    }

    private static IEnumerable<Type> CollectMemberAndParameterTypes(Type type)
    {
        const BindingFlags flags = BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance | BindingFlags.Static | BindingFlags.DeclaredOnly;

        foreach (var field in type.GetFields(flags)) yield return field.FieldType;
        foreach (var prop in type.GetProperties(flags)) yield return prop.PropertyType;
        foreach (var ctor in type.GetConstructors(flags))
        {
            foreach (var param in ctor.GetParameters()) yield return param.ParameterType;
        }
        foreach (var method in type.GetMethods(flags))
        {
            yield return method.ReturnType;
            foreach (var param in method.GetParameters()) yield return param.ParameterType;
        }
    }
}
