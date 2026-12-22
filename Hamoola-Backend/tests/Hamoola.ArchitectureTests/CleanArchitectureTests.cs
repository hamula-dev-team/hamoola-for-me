using System.Reflection;
using Hamoola.BuildingBlocks;
using Hamoola.Modules.Staff.APIs;
using Hamoola.Modules.Identity.APIs;
using Hamoola.Modules.Profiles.APIs;
using Hamoola.Modules.Verification.APIs;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Migrations;
using Xunit;

namespace Hamoola.ArchitectureTests;

public sealed class CleanArchitectureTests
{
    private static readonly Assembly BuildingBlocksAssembly = typeof(BuildingBlocksExtensions).Assembly;
    private static readonly Assembly StaffAssembly = typeof(StaffModuleExtensions).Assembly;
    private static readonly Assembly IdentityAssembly = typeof(IdentityModuleExtensions).Assembly;
    private static readonly Assembly ProfilesAssembly = typeof(ProfilesModuleExtensions).Assembly;
    private static readonly Assembly VerificationAssembly = typeof(VerificationModuleExtensions).Assembly;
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
    [InlineData("Staff")]
    [InlineData("Identity")]
    [InlineData("Profiles")]
    [InlineData("Verification")]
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
            "Hamoola.BuildingBlocks.Http",
            "Microsoft.EntityFrameworkCore",
            "Npgsql",
            "Dapper",
            "Microsoft.AspNetCore"
        };

        Assert.Empty(CollectTypeDependencyViolations(domainTypes, forbiddenPrefixes));
    }

    [Theory]
    [InlineData("Staff")]
    [InlineData("Identity")]
    [InlineData("Profiles")]
    [InlineData("Verification")]
    public void ModuleApplication_Types_MustNotDependOnInfrastructureOrHttp(string moduleName)
    {
        var (assembly, rootNs) = ResolveModule(moduleName);
        var applicationTypes = GetNamespaceTypes(assembly, $"{rootNs}.Application");
        Assert.NotEmpty(applicationTypes);

        var forbiddenPrefixes = new[]
        {
            $"{rootNs}.Infrastructure",
            $"{rootNs}.APIs",
            "Hamoola.BuildingBlocks.Http",
            "Microsoft.EntityFrameworkCore",
            "Npgsql",
            "Dapper",
            "Microsoft.AspNetCore.Http"
        };

        Assert.Empty(CollectTypeDependencyViolations(applicationTypes, forbiddenPrefixes));
    }

    [Theory]
    [InlineData("Staff")]
    [InlineData("Identity")]
    [InlineData("Profiles")]
    [InlineData("Verification")]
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
        var staffRefs = StaffAssembly.GetReferencedAssemblies().Select(a => a.Name ?? string.Empty).ToList();
        var identityRefs = IdentityAssembly.GetReferencedAssemblies().Select(a => a.Name ?? string.Empty).ToList();
        var profilesRefs = ProfilesAssembly.GetReferencedAssemblies().Select(a => a.Name ?? string.Empty).ToList();
        var verificationRefs = VerificationAssembly.GetReferencedAssemblies().Select(a => a.Name ?? string.Empty).ToList();

        Assert.DoesNotContain(staffRefs, r => r.StartsWith("Hamoola.Modules.", StringComparison.Ordinal));
        Assert.DoesNotContain(identityRefs, r => r.StartsWith("Hamoola.Modules.", StringComparison.Ordinal));
        Assert.DoesNotContain(profilesRefs, r => r.StartsWith("Hamoola.Modules.Staff", StringComparison.Ordinal));
        Assert.DoesNotContain(verificationRefs, r => r.StartsWith("Hamoola.Modules.Staff", StringComparison.Ordinal));

        var forbiddenStaffInternals = new[]
        {
            "Hamoola.Modules.Staff.Domain",
            "Hamoola.Modules.Staff.Infrastructure",
            "Hamoola.Modules.Staff.APIs"
        };
        Assert.Empty(CollectTypeDependencyViolations(IdentityAssembly.GetTypes().ToList(), forbiddenStaffInternals));
        Assert.Empty(CollectTypeDependencyViolations(ProfilesAssembly.GetTypes().ToList(), forbiddenStaffInternals));
        Assert.Empty(CollectTypeDependencyViolations(VerificationAssembly.GetTypes().ToList(), forbiddenStaffInternals));

        var forbiddenSiblingInternals = new[]
        {
            "Hamoola.Modules.Identity.Domain",
            "Hamoola.Modules.Identity.Infrastructure",
            "Hamoola.Modules.Identity.APIs",
            "Hamoola.Modules.Profiles.Domain",
            "Hamoola.Modules.Profiles.Infrastructure",
            "Hamoola.Modules.Profiles.APIs",
            "Hamoola.Modules.Verification.Domain",
            "Hamoola.Modules.Verification.Infrastructure",
            "Hamoola.Modules.Verification.APIs"
        };
        Assert.Empty(CollectTypeDependencyViolations(
            VerificationAssembly.GetTypes().ToList(),
            forbiddenSiblingInternals.Where(p => !p.StartsWith("Hamoola.Modules.Verification", StringComparison.Ordinal)).ToArray()));
        Assert.Empty(CollectTypeDependencyViolations(
            ProfilesAssembly.GetTypes().ToList(),
            forbiddenSiblingInternals.Where(p => !p.StartsWith("Hamoola.Modules.Profiles", StringComparison.Ordinal)).ToArray()));
    }

    [Theory]
    [InlineData("Staff")]
    [InlineData("Identity")]
    [InlineData("Profiles")]
    [InlineData("Verification")]
    public void ModuleEndpoints_MustNotDependOnInfrastructureOrDbContext(string moduleName)
    {
        var (assembly, rootNs) = ResolveModule(moduleName);
        var endpointTypes = GetNamespaceTypes(assembly, $"{rootNs}.APIs.Endpoints");
        Assert.NotEmpty(endpointTypes);

        var forbiddenPrefixes = new[]
        {
            $"{rootNs}.Infrastructure",
            "Microsoft.EntityFrameworkCore"
        };

        Assert.Empty(CollectTypeDependencyViolations(endpointTypes, forbiddenPrefixes));
    }

    [Fact]
    public void HamoolaApi_CompositionRoot_MustNotDependOnInfrastructureOrDbContext()
    {
        var apiTypes = ApiAssembly.GetTypes();
        var forbiddenPrefixes = new[]
        {
            "Hamoola.Modules.Staff.Infrastructure",
            "Hamoola.Modules.Identity.Infrastructure",
            "Hamoola.Modules.Profiles.Infrastructure",
            "Hamoola.Modules.Verification.Infrastructure",
            "Microsoft.EntityFrameworkCore"
        };

        var violations = CollectTypeDependencyViolations(apiTypes, forbiddenPrefixes);
        var inheritsDbContext = apiTypes.Any(t => typeof(DbContext).IsAssignableFrom(t));

        Assert.Empty(violations);
        Assert.False(inheritsDbContext);
    }

    [Fact]
    public void VerificationPersistence_MustNotBypassModuleContractsWithDirectStaffSql()
    {
        var backendRoot = ResolveBackendRoot();
        var verificationInfraDir = Path.Combine(
            backendRoot,
            "Modules",
            "Verification",
            "Hamoola.Modules.Verification",
            "Infrastructure");

        var offendingFiles = Directory
            .EnumerateFiles(verificationInfraDir, "*.cs", SearchOption.AllDirectories)
            .Where(path =>
            {
                var content = File.ReadAllText(path);
                return content.Contains("staff.is_super_admin", StringComparison.OrdinalIgnoreCase)
                    || content.Contains("staff.get_staff", StringComparison.OrdinalIgnoreCase);
            })
            .Select(Path.GetFileName)
            .ToList();

        Assert.Empty(offendingFiles);
    }

    [Fact]
    public void LocalizationResxFiles_MustHaveExactKeyParityBetweenDefaultEnglishAndArabic()
    {
        var backendRoot = ResolveBackendRoot();
        var defaultResxFiles = Directory
            .EnumerateFiles(backendRoot, "*.resx", SearchOption.AllDirectories)
            .Where(p => !p.EndsWith(".ar.resx", StringComparison.OrdinalIgnoreCase) &&
                        !p.Contains($"{Path.DirectorySeparatorChar}obj{Path.DirectorySeparatorChar}", StringComparison.OrdinalIgnoreCase) &&
                        !p.Contains($"{Path.DirectorySeparatorChar}bin{Path.DirectorySeparatorChar}", StringComparison.OrdinalIgnoreCase))
            .ToList();

        Assert.NotEmpty(defaultResxFiles);

        foreach (var defaultResx in defaultResxFiles)
        {
            var arResx = Path.ChangeExtension(defaultResx, ".ar.resx");
            Assert.True(File.Exists(arResx), $"Missing Arabic resource file '{arResx}' for '{defaultResx}'.");

            var defaultKeys = ReadResxKeys(defaultResx);
            var arKeys = ReadResxKeys(arResx);

            var missingInArabic = defaultKeys.Except(arKeys, StringComparer.Ordinal).ToList();
            var extraInArabic = arKeys.Except(defaultKeys, StringComparer.Ordinal).ToList();

            Assert.True(missingInArabic.Count == 0, $"Keys missing in '{Path.GetFileName(arResx)}': {string.Join(", ", missingInArabic)}");
            Assert.True(extraInArabic.Count == 0, $"Extra keys in '{Path.GetFileName(arResx)}': {string.Join(", ", extraInArabic)}");
        }
    }

    private static string ResolveBackendRoot()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            if (File.Exists(Path.Combine(dir.FullName, "Hamoola.slnx")))
            {
                return dir.FullName;
            }
            dir = dir.Parent;
        }
        throw new DirectoryNotFoundException("Could not locate Hamoola.slnx root directory.");
    }

    private static HashSet<string> ReadResxKeys(string resxPath)
    {
        var doc = System.Xml.Linq.XDocument.Load(resxPath);
        return doc.Root?
            .Elements("data")
            .Select(e => e.Attribute("name")?.Value)
            .Where(name => !string.IsNullOrWhiteSpace(name))
            .Cast<string>()
            .ToHashSet(StringComparer.Ordinal) ?? [];
    }

    private static (Assembly Assembly, string RootNamespace) ResolveModule(string moduleName) => moduleName switch
    {
        "Staff" => (StaffAssembly, "Hamoola.Modules.Staff"),
        "Identity" => (IdentityAssembly, "Hamoola.Modules.Identity"),
        "Profiles" => (ProfilesAssembly, "Hamoola.Modules.Profiles"),
        "Verification" => (VerificationAssembly, "Hamoola.Modules.Verification"),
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
