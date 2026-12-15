using System.Reflection;
using Hamoola.BuildingBlocks;
using Hamoola.Modules.Administration.APIs;
using Hamoola.Modules.Catalog.APIs;
using Hamoola.Modules.Identity.APIs;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Migrations;
using Xunit;

namespace Hamoola.ArchitectureTests;

public sealed class CleanArchitectureTests
{
    private static readonly Assembly BuildingBlocksAssembly = typeof(BuildingBlocksExtensions).Assembly;
    private static readonly Assembly AdministrationAssembly = typeof(AdministrationModuleExtensions).Assembly;
    private static readonly Assembly CatalogAssembly = typeof(CatalogModuleExtensions).Assembly;
    private static readonly Assembly IdentityAssembly = typeof(IdentityModuleExtensions).Assembly;
    private static readonly Assembly ApiAssembly = typeof(Program).Assembly;

    [Fact]
    public void BuildingBlocks_References_MustNotDependOnEfCoreNpgsqlOrModules()
    {
        var forbiddenPrefixes = new[]
        {
            "Microsoft.EntityFrameworkCore",
            "Npgsql",
            "Dapper",
            "Hamoola.Modules."
        };

        var violations = BuildingBlocksAssembly
            .GetReferencedAssemblies()
            .Select(a => a.Name ?? string.Empty)
            .Where(name => forbiddenPrefixes.Any(p => name.StartsWith(p, StringComparison.OrdinalIgnoreCase)))
            .ToList();

        Assert.Empty(violations);
    }

    [Theory]
    [InlineData("Administration")]
    [InlineData("Catalog")]
    [InlineData("Identity")]
    public void ModuleDomain_Types_MustNotDependOnOuterLayersOrPersistence(string moduleName)
    {
        var (assembly, rootNs) = ResolveModule(moduleName);
        var domainTypes = GetNamespaceTypes(assembly, $"{rootNs}.Domain");
        Assert.NotEmpty(domainTypes);

        var forbiddenPrefixes = new[]
        {
            $"{rootNs}.Application",
            $"{rootNs}.Infrastructure",
            $"{rootNs}.APIs",
            "Microsoft.EntityFrameworkCore",
            "Npgsql",
            "Dapper",
            "Microsoft.AspNetCore"
        };

        Assert.Empty(CollectTypeDependencyViolations(domainTypes, forbiddenPrefixes));
    }

    [Theory]
    [InlineData("Administration")]
    [InlineData("Catalog")]
    [InlineData("Identity")]
    public void ModuleApplication_Types_MustNotDependOnInfrastructureOrHttp(string moduleName)
    {
        var (assembly, rootNs) = ResolveModule(moduleName);
        var applicationTypes = GetNamespaceTypes(assembly, $"{rootNs}.Application");
        Assert.NotEmpty(applicationTypes);

        var forbiddenPrefixes = new[]
        {
            $"{rootNs}.Infrastructure",
            $"{rootNs}.APIs",
            "Microsoft.EntityFrameworkCore",
            "Npgsql",
            "Dapper",
            "Microsoft.AspNetCore.Http"
        };

        Assert.Empty(CollectTypeDependencyViolations(applicationTypes, forbiddenPrefixes));
    }

    [Theory]
    [InlineData("Administration")]
    [InlineData("Catalog")]
    [InlineData("Identity")]
    public void ModuleInfrastructure_PersistenceTypes_MustBeInternal(string moduleName)
    {
        var (assembly, rootNs) = ResolveModule(moduleName);
        var publicInfraTypes = assembly.GetTypes()
            .Where(t => t.IsPublic &&
                        !typeof(Migration).IsAssignableFrom(t) &&
                        t.Namespace is not null &&
                        t.Namespace.StartsWith($"{rootNs}.Infrastructure", StringComparison.Ordinal))
            .Select(t => t.FullName!)
            .ToList();

        Assert.Empty(publicInfraTypes);
    }

    [Fact]
    public void Modules_MustRemainIsolatedFromEachOtherInternals()
    {
        var adminRefs = AdministrationAssembly.GetReferencedAssemblies().Select(a => a.Name ?? string.Empty);
        var catalogRefs = CatalogAssembly.GetReferencedAssemblies().Select(a => a.Name ?? string.Empty);
        var identityRefs = IdentityAssembly.GetReferencedAssemblies().Select(a => a.Name ?? string.Empty);

        Assert.DoesNotContain(adminRefs, r => r.StartsWith("Hamoola.Modules.Catalog", StringComparison.Ordinal));
        Assert.DoesNotContain(adminRefs, r => r.StartsWith("Hamoola.Modules.Identity", StringComparison.Ordinal));
        Assert.DoesNotContain(catalogRefs, r => r.StartsWith("Hamoola.Modules.Administration", StringComparison.Ordinal));
        Assert.DoesNotContain(catalogRefs, r => r.StartsWith("Hamoola.Modules.Identity", StringComparison.Ordinal));
        Assert.DoesNotContain(identityRefs, r => r.StartsWith("Hamoola.Modules.Catalog", StringComparison.Ordinal));

        var forbiddenAdminInternals = new[]
        {
            "Hamoola.Modules.Administration.Domain",
            "Hamoola.Modules.Administration.Infrastructure",
            "Hamoola.Modules.Administration.APIs"
        };
        Assert.Empty(CollectTypeDependencyViolations(IdentityAssembly.GetTypes().ToList(), forbiddenAdminInternals));
    }

    [Fact]
    public void HamoolaApi_CompositionRoot_MustNotDependOnInfrastructureOrDbContext()
    {
        var apiTypes = ApiAssembly.GetTypes();
        var forbiddenPrefixes = new[]
        {
            "Hamoola.Modules.Administration.Infrastructure",
            "Hamoola.Modules.Catalog.Infrastructure",
            "Hamoola.Modules.Identity.Infrastructure",
            "Microsoft.EntityFrameworkCore"
        };

        var violations = CollectTypeDependencyViolations(apiTypes, forbiddenPrefixes);
        var inheritsDbContext = apiTypes.Any(t => typeof(DbContext).IsAssignableFrom(t));

        Assert.Empty(violations);
        Assert.False(inheritsDbContext);
    }

    private static (Assembly Assembly, string RootNamespace) ResolveModule(string moduleName) => moduleName switch
    {
        "Administration" => (AdministrationAssembly, "Hamoola.Modules.Administration"),
        "Catalog" => (CatalogAssembly, "Hamoola.Modules.Catalog"),
        "Identity" => (IdentityAssembly, "Hamoola.Modules.Identity"),
        _ => throw new ArgumentOutOfRangeException(nameof(moduleName), moduleName, null)
    };

    private static List<Type> GetNamespaceTypes(Assembly assembly, string namespacePrefix)
        => assembly.GetTypes()
            .Where(t => t.Namespace is not null && t.Namespace.StartsWith(namespacePrefix, StringComparison.Ordinal))
            .ToList();

    private static List<string> CollectTypeDependencyViolations(
        IEnumerable<Type> sourceTypes,
        string[] forbiddenPrefixes)
    {
        const BindingFlags flags = BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance | BindingFlags.Static | BindingFlags.DeclaredOnly;
        var violations = new List<string>();

        foreach (var type in sourceTypes)
        {
            var inspectedTypes = new List<Type>();

            if (type.BaseType is not null)
            {
                inspectedTypes.Add(type.BaseType);
            }

            inspectedTypes.AddRange(type.GetInterfaces());
            inspectedTypes.AddRange(type.GetFields(flags).Select(f => f.FieldType));
            inspectedTypes.AddRange(type.GetProperties(flags).Select(p => p.PropertyType));

            foreach (var ctor in type.GetConstructors(flags))
            {
                inspectedTypes.AddRange(ctor.GetParameters().Select(p => p.ParameterType));
            }

            foreach (var method in type.GetMethods(flags))
            {
                inspectedTypes.Add(method.ReturnType);
                inspectedTypes.AddRange(method.GetParameters().Select(p => p.ParameterType));
            }

            foreach (var dep in inspectedTypes)
            {
                foreach (var unwrapped in UnwrapTypes(dep))
                {
                    var ns = unwrapped.Namespace ?? string.Empty;
                    if (forbiddenPrefixes.Any(prefix => ns.StartsWith(prefix, StringComparison.Ordinal)))
                    {
                        violations.Add($"{type.FullName} -> {unwrapped.FullName}");
                    }
                }
            }
        }

        return violations.Distinct().ToList();
    }

    private static IEnumerable<Type> UnwrapTypes(Type type)
    {
        yield return type;
        if (type.IsGenericType)
        {
            foreach (var arg in type.GetGenericArguments())
            {
                foreach (var nested in UnwrapTypes(arg))
                {
                    yield return nested;
                }
            }
        }
    }
}
