namespace Hamoola.Modules.Identity.Application.Abstractions;

public sealed record ResolvedDeviceMetadata(
    string DeviceName,
    string? DeviceModel,
    string? OsName,
    string ClientPlatform);

/// <summary>Resolves human-readable device metadata from HTTP headers and User-Agent strings.</summary>
public interface IDeviceMetadataResolver
{
    ResolvedDeviceMetadata Resolve(IdentityRefreshMetadata metadata);
}
