using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain.Entities;
using MyCSharp.HttpUserAgentParser;

namespace Hamoola.Modules.Identity.Infrastructure.Services;

/// <summary>
/// Resolves human-readable device names, models, and OS names from explicit mobile headers
/// or web User-Agent + Sec-CH-UA-Model hints using <c>MyCSharp.HttpUserAgentParser</c>.
/// </summary>
internal sealed class DeviceMetadataResolver : IDeviceMetadataResolver
{
    public ResolvedDeviceMetadata Resolve(IdentityRefreshMetadata metadata)
    {
        var platform = TrustedDevice.NormalizeTrustedPlatform(metadata.ClientPlatform, metadata.OsName);
        var explicitName = Truncate(metadata.DeviceName, 120);
        var explicitModel = Truncate(metadata.DeviceModel, 120);
        var explicitOs = Truncate(metadata.OsName, 60);

        if (platform is "MOBILE_ANDROID" or "MOBILE_IOS")
        {
            var osName = explicitOs ?? (platform == "MOBILE_IOS" ? "iOS" : "Android");
            var deviceName = explicitName
                ?? (!string.IsNullOrWhiteSpace(explicitModel)
                    ? Truncate($"{explicitModel} · {osName}", 120)!
                    : (platform == "MOBILE_IOS" ? "iOS Device" : "Android Device"));

            return new ResolvedDeviceMetadata(deviceName, explicitModel, osName, platform);
        }

        // WEB platform: parse User-Agent with MyCSharp.HttpUserAgentParser + Sec-CH-UA-Model fallback
        string? parsedBrowser = null;
        string? parsedOs = null;
        string? parsedMobileDevice = null;

        if (!string.IsNullOrWhiteSpace(metadata.UserAgent))
        {
            var info = HttpUserAgentParser.Parse(metadata.UserAgent);
            parsedBrowser = CleanToken(info.Name);
            parsedOs = CleanToken(info.Platform?.Name);
            parsedMobileDevice = CleanToken(info.MobileDeviceType);
        }

        var secModel = CleanSecChUaModel(metadata.SecChUaModel);
        var os = explicitOs ?? parsedOs;
        var model = explicitModel ?? secModel ?? parsedMobileDevice;

        string webName;
        if (!string.IsNullOrWhiteSpace(explicitName))
        {
            webName = explicitName;
        }
        else if (!string.IsNullOrWhiteSpace(parsedBrowser) && !string.IsNullOrWhiteSpace(os))
        {
            webName = Truncate($"{parsedBrowser} · {os}", 120)!;
        }
        else if (!string.IsNullOrWhiteSpace(parsedBrowser))
        {
            webName = Truncate(parsedBrowser, 120)!;
        }
        else if (!string.IsNullOrWhiteSpace(os))
        {
            webName = Truncate($"{os} Browser", 120)!;
        }
        else
        {
            webName = "Web Browser";
        }

        return new ResolvedDeviceMetadata(webName, model, os, "WEB");
    }

    private static string? CleanSecChUaModel(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return null;
        }

        var trimmed = raw.Trim().Trim('"').Trim();
        return string.IsNullOrWhiteSpace(trimmed) ? null : Truncate(trimmed, 120);
    }

    private static string? CleanToken(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        var trimmed = value.Trim();
        return string.Equals(trimmed, "Unknown", StringComparison.OrdinalIgnoreCase) ? null : trimmed;
    }

    private static string? Truncate(string? value, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        var trimmed = value.Trim();
        return trimmed.Length <= maxLength ? trimmed : trimmed[..maxLength];
    }
}
