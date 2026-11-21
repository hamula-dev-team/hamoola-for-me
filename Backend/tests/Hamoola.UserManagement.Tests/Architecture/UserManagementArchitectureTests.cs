using System.Reflection;
using Hamoola.UserManagement.Domain.Entities;
using Xunit;

namespace Hamoola.UserManagement.Tests.Architecture;

public class UserManagementArchitectureTests
{
    private static readonly Assembly UserManagementAssembly = typeof(UserProfile).Assembly;

    [Fact]
    public void DomainLayer_ShouldNotDependOn_Application_Apis_Or_Infrastructure()
    {
        var domainTypes = UserManagementAssembly.GetTypes()
            .Where(t => t.Namespace != null && t.Namespace.StartsWith("Hamoola.UserManagement.Domain"))
            .ToList();

        Assert.NotEmpty(domainTypes);

        var forbiddenNamespaces = new[]
        {
            "Hamoola.UserManagement.APIs",
            "Hamoola.UserManagement.Application",
            "Hamoola.UserManagement.Infrastructure",
            "Microsoft.AspNetCore"
        };

        foreach (var type in domainTypes)
        {
            // Check base type and interfaces
            if (type.BaseType != null && type.BaseType != typeof(object))
            {
                AssertForbidden(type, type.BaseType, forbiddenNamespaces);
            }

            foreach (var iface in type.GetInterfaces())
            {
                AssertForbidden(type, iface, forbiddenNamespaces);
            }

            // Check fields
            foreach (var field in type.GetFields(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance | BindingFlags.Static))
            {
                AssertForbidden(type, field.FieldType, forbiddenNamespaces);
            }

            // Check properties
            foreach (var prop in type.GetProperties(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance | BindingFlags.Static))
            {
                AssertForbidden(type, prop.PropertyType, forbiddenNamespaces);
            }

            // Check method parameters and return types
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
    public void ApplicationLayer_ShouldNotDependOn_InfrastructureImplementations()
    {
        var applicationTypes = UserManagementAssembly.GetTypes()
            .Where(t => t.Namespace != null && t.Namespace.StartsWith("Hamoola.UserManagement.Application"))
            .ToList();

        Assert.NotEmpty(applicationTypes);

        var forbiddenNamespaces = new[]
        {
            "Hamoola.UserManagement.Infrastructure"
        };

        foreach (var type in applicationTypes)
        {
            foreach (var field in type.GetFields(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance))
            {
                AssertForbidden(type, field.FieldType, forbiddenNamespaces);
            }

            foreach (var prop in type.GetProperties(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance))
            {
                AssertForbidden(type, prop.PropertyType, forbiddenNamespaces);
            }

            foreach (var ctor in type.GetConstructors())
            {
                foreach (var param in ctor.GetParameters())
                {
                    AssertForbidden(type, param.ParameterType, forbiddenNamespaces);
                }
            }
        }
    }

    [Fact]
    public void UserManagementModule_ShouldNotDirectlyReference_IdentityInternalStores()
    {
        var allTypes = UserManagementAssembly.GetTypes();

        foreach (var type in allTypes)
        {
            foreach (var field in type.GetFields(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance | BindingFlags.Static))
            {
                Assert.DoesNotContain("Hamoola.Identity.Infrastructure", field.FieldType.Namespace ?? string.Empty);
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
