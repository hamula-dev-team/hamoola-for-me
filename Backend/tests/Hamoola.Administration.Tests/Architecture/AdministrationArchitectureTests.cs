using System.Reflection;
using Hamoola.Administration.Domain.Entities;
using Xunit;

namespace Hamoola.Administration.Tests.Architecture;

public class AdministrationArchitectureTests
{
    private static readonly Assembly AdministrationAssembly = typeof(AdminAuditLog).Assembly;

    [Fact]
    public void DomainLayer_ShouldNotDependOn_Application_Apis_Or_Infrastructure()
    {
        var domainTypes = AdministrationAssembly.GetTypes()
            .Where(t => t.Namespace != null && t.Namespace.StartsWith("Hamoola.Administration.Domain"))
            .ToList();

        Assert.NotEmpty(domainTypes);

        var forbiddenNamespaces = new[]
        {
            "Hamoola.Administration.APIs",
            "Hamoola.Administration.Application",
            "Hamoola.Administration.Infrastructure",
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
    public void ApplicationLayer_ShouldNotDependOn_InfrastructureImplementations()
    {
        var applicationTypes = AdministrationAssembly.GetTypes()
            .Where(t => t.Namespace != null && t.Namespace.StartsWith("Hamoola.Administration.Application"))
            .ToList();

        Assert.NotEmpty(applicationTypes);

        var forbiddenNamespaces = new[]
        {
            "Hamoola.Administration.Infrastructure"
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
