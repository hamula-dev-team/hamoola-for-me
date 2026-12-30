using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Infrastructure.Services;
using Xunit;

namespace Hamoola.UnitTests;

public sealed class TrustedDeviceTests
{
    [Fact]
    public void DeviceMetadataResolver_MobileAndroid_PrefersExplicitHeaders()
    {
        var meta = new IdentityRefreshMetadata(
            "MOBILE_ANDROID",
            "dev-1",
            "10.0.0.1",
            "Dart/3.14",
            DeviceName: "LG Stylo 6",
            DeviceModel: "LM-Q730",
            OsName: "Android 11");

        var resolver = new DeviceMetadataResolver();
        var resolved = resolver.Resolve(meta);

        Assert.Equal("LG Stylo 6", resolved.DeviceName);
        Assert.Equal("LM-Q730", resolved.DeviceModel);
        Assert.Equal("Android 11", resolved.OsName);
        Assert.Equal("MOBILE_ANDROID", resolved.ClientPlatform);
    }

    [Fact]
    public void DeviceMetadataResolver_MobileFallbacks_ResolveCleanly()
    {
        var androidMeta = new IdentityRefreshMetadata("MOBILE_ANDROID", "dev-2", null, null);
        var iosMeta = new IdentityRefreshMetadata("MOBILE", "dev-3", null, null, OsName: "iOS 18.1");

        var resolver = new DeviceMetadataResolver();
        var androidResolved = resolver.Resolve(androidMeta);
        var iosResolved = resolver.Resolve(iosMeta);

        Assert.Equal("Android Device", androidResolved.DeviceName);
        Assert.Equal("Android", androidResolved.OsName);
        Assert.Equal("MOBILE_ANDROID", androidResolved.ClientPlatform);

        Assert.Equal("iOS Device", iosResolved.DeviceName);
        Assert.Equal("iOS 18.1", iosResolved.OsName);
        Assert.Equal("MOBILE_IOS", iosResolved.ClientPlatform);
    }

    [Fact]
    public void DeviceMetadataResolver_WebUserAgent_ParsesBrowserOsAndSecChUaModel()
    {
        var meta = new IdentityRefreshMetadata(
            "WEB",
            "web-1",
            "127.0.0.1",
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
            SecChUaModel: "\"Surface Laptop\"");

        var resolver = new DeviceMetadataResolver();
        var resolved = resolver.Resolve(meta);

        Assert.Equal("WEB", resolved.ClientPlatform);
        Assert.Contains("Chrome", resolved.DeviceName, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("Windows", resolved.DeviceName, StringComparison.OrdinalIgnoreCase);
        Assert.Equal("Surface Laptop", resolved.DeviceModel);
        Assert.Equal("Windows 10", resolved.OsName);
    }

    [Fact]
    public void DeviceMetadataResolver_WebEmptyUserAgent_FallsBackToWebBrowser()
    {
        var meta = new IdentityRefreshMetadata("WEB", "web-2", null, null);

        var resolver = new DeviceMetadataResolver();
        var resolved = resolver.Resolve(meta);

        Assert.Equal("Web Browser", resolved.DeviceName);
        Assert.Equal("WEB", resolved.ClientPlatform);
    }

    [Fact]
    public void TrustedDevice_PrimaryInvariant_ClearsExpiryAndSupportsPromoteDemoteRevoke()
    {
        var now = new DateTimeOffset(2026, 12, 30, 12, 0, 0, TimeSpan.Zero);
        var userId = Guid.NewGuid();

        var primary = TrustedDevice.Create(
            userId,
            "device-primary",
            "Chrome · Windows",
            null,
            "Windows",
            "WEB",
            isPrimary: true,
            trustSource: "INITIAL_REGISTRATION",
            trustExpiresAt: now.AddDays(90),
            lastSeenIp: "10.0.0.1",
            nowUtc: now);

        Assert.True(primary.IsPrimary);
        Assert.Null(primary.TrustExpiresAt);
        Assert.True(primary.IsActive(now.AddDays(365)));

        var secondary = TrustedDevice.Create(
            userId,
            "device-secondary",
            "LG Stylo 6",
            "LM-Q730",
            "Android",
            "MOBILE_ANDROID",
            isPrimary: false,
            trustSource: "DEVICE_OTP",
            trustExpiresAt: now.AddDays(90),
            lastSeenIp: "10.0.0.2",
            nowUtc: now);

        Assert.False(secondary.IsPrimary);
        Assert.NotNull(secondary.TrustExpiresAt);
        Assert.True(secondary.IsActive(now.AddDays(89)));
        Assert.True(secondary.IsExpired(now.AddDays(90)));

        // Promote secondary -> primary, demote old primary
        var later = now.AddDays(5);
        primary.DemoteFromPrimary(later.AddDays(90), later);
        secondary.PromoteToPrimary(later);

        Assert.False(primary.IsPrimary);
        Assert.Equal(later.AddDays(90), primary.TrustExpiresAt);
        Assert.True(secondary.IsPrimary);
        Assert.Null(secondary.TrustExpiresAt);

        // Revoke demoted primary
        primary.Revoke("USER_REMOVED", later.AddMinutes(1));
        Assert.NotNull(primary.RevokedAt);
        Assert.Equal("USER_REMOVED", primary.RevokeReason);
        Assert.False(primary.IsActive(later.AddMinutes(1)));
    }
}
