
using Microsoft.AspNetCore.Mvc.ApplicationParts;
using System.Reflection;

namespace Hamoola.API.Configuration;

public static class ModuleRegistration
{
    public static IMvcBuilder AddModuleControllers(
        this IMvcBuilder mvcBuilder,
        params Assembly[] moduleAssemblies)
    {
        foreach (var assembly in moduleAssemblies)
        {
            mvcBuilder.AddApplicationPart(assembly);
        }

        return mvcBuilder;
    }
}
