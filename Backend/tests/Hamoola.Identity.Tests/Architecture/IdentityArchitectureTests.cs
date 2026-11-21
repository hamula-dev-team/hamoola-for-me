using System.Reflection;
using Hamoola.Identity.Domain.Entities;
using Hamoola.Identity.Infrastructure;
using Xunit;

namespace Hamoola.Identity.Tests.Architecture;

public class IdentityArchitectureTests
{
    private static readonly Assembly IdentityAssembly = typeof(OtpChallenge).Assembly;

    [Fact]
    public void DomainLayer_ShouldNotDependOn_Application_Apis_Or_Infrastructure()
    {
        var domainTypes = IdentityAssembly.GetTypes()
            .Where(t => t.Namespace != null && t.Namespace.StartsWith("Hamoola.Identity.Domain"))
            .ToList();

        Assert.NotEmpty(domainTypes);

        var forbiddenNamespaces = new[]
        {
            "Hamoola.Identity.APIs",
            "Hamoola.Identity.Application",
            "Hamoola.Identity.Infrastructure",
            "Microsoft.AspNetCore"
        };

        foreach (var type in domainTypes)
        {
            if (type.BaseType != null && type.BaseType != typeof(object))
            {
                AssertForbidden(type, type.BaseType, forbiddenNamespaces);
            }

            foreach (var iface in type.GetInterfaces())
            {
                AssertForbidden(type, iface, forbiddenNamespaces);
            }

            foreach (var field in type.GetFields(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance | BindingFlags.Static))
            {
                AssertForbidden(type, field.FieldType, forbiddenNamespaces);
            }

            foreach (var prop in type.GetProperties(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance | BindingFlags.Static))
            {
                AssertForbidden(type, prop.PropertyType, forbiddenNamespaces);
            }

            foreach (var method in type.GetMethods(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance | BindingFlags.Static | BindingFlags.DeclaredOnly))
            {
                AssertForbidden(type, method.ReturnType, forbiddenNamespaces);
                foreach (var param in method.GetParameters())
                {
                    AssertForbidden(type, param.ParameterType, forbiddenNamespaces);
                }
            }
        }
    }

    [Fact]
    public void ApplicationLayer_ShouldNotDependOn_InfrastructureStores_Or_BackgroundServices()
    {
        var applicationTypes = IdentityAssembly.GetTypes()
            .Where(t => t.Namespace != null && t.Namespace.StartsWith("Hamoola.Identity.Application"))
            .ToList();

        Assert.NotEmpty(applicationTypes);

        // Concrete stores and background cleanup workers must never be referenced by Application
        var forbiddenTypes = new[]
        {
            typeof(InMemoryIdentitySessionStore),
            typeof(InMemoryOtpStore),
            typeof(InMemoryPasswordRecoveryStore),
            typeof(InMemoryProvisioningRequestStore),
            typeof(InMemoryIdentityUserStore),
            typeof(IdentitySessionCleanupService),
            typeof(OtpCleanupService),
            typeof(PasswordRecoveryCleanupService)
        };

        foreach (var type in applicationTypes)
        {
            foreach (var field in type.GetFields(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance))
            {
                Assert.DoesNotContain(field.FieldType, forbiddenTypes);
            }

            foreach (var prop in type.GetProperties(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance))
            {
                Assert.DoesNotContain(prop.PropertyType, forbiddenTypes);
            }

            foreach (var ctor in type.GetConstructors())
            {
                foreach (var param in ctor.GetParameters())
                {
                    Assert.DoesNotContain(param.ParameterType, forbiddenTypes);
                }
            }
        }
    }

    [Fact]
    public void IdentityModule_ShouldNotDirectlyReference_UserManagementInternalStores()
    {
        var allTypes = IdentityAssembly.GetTypes();

        foreach (var type in allTypes)
        {
            foreach (var field in type.GetFields(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance | BindingFlags.Static))
            {
                Assert.DoesNotContain("Hamoola.UserManagement.Infrastructure", field.FieldType.Namespace ?? string.Empty);
            }
        }
    }

    private static void AssertForbidden(Type declaringType, Type referencedType, string[] forbiddenNamespaces)
    {
        var actualType = referencedType.IsGenericType ? referencedType.GetGenericTypeDefinition() : referencedType;
        if (actualType.IsArray)
        {
            actualType = actualType.GetElementType()!;
        }

        var ns = actualType.Namespace;
        if (string.IsNullOrEmpty(ns))
            return;

        foreach (var forbidden in forbiddenNamespaces)
        {
            Assert.False(
                ns.StartsWith(forbidden, StringComparison.Ordinal),
                $"Architecture violation: Type '{declaringType.FullName}' in Domain/Application references forbidden namespace '{ns}' on type '{actualType.FullName}'.");
        }
    }
}
