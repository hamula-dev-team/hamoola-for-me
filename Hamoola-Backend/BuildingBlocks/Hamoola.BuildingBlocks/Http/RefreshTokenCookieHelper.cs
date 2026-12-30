using System.Text.Json;
using Hamoola.BuildingBlocks.Security;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace Hamoola.BuildingBlocks.Http;

/// <summary>
/// Resolves client transport metadata and manages HttpOnly refresh-token cookies for web portals.
/// </summary>
public static class RefreshTokenCookieHelper
{
    private sealed record RefreshTokenBody(string? RefreshToken);
    public sealed record RefreshClientMetadata(
        string ClientPlatform,
        bool IsMobile,
        string? DeviceId,
        string? ClientIp,
        string? UserAgent,
        string? DeviceName = null,
        string? DeviceModel = null,
        string? OsName = null);

    /// <summary>Extracts normalized client platform, device id, IP, User-Agent, and device headers from HTTP requests.</summary>
    public static RefreshClientMetadata ExtractClientMetadata(HttpContext httpContext)
    {
        var platformHeader = httpContext.Request.Headers[RefreshTokenCrypto.ClientPlatformHeader].FirstOrDefault();
        var clientPlatform = RefreshTokenCrypto.NormalizeClientPlatform(platformHeader);
        var deviceId = RefreshTokenCrypto.NormalizeDeviceId(
            httpContext.Request.Headers[RefreshTokenCrypto.DeviceIdHeader].FirstOrDefault());

        var ip = httpContext.Connection.RemoteIpAddress?.ToString();
        if (!string.IsNullOrWhiteSpace(ip) && ip.Length > 64)
        {
            ip = ip[..64];
        }

        var userAgent = httpContext.Request.Headers.UserAgent.FirstOrDefault();
        if (!string.IsNullOrWhiteSpace(userAgent) && userAgent.Length > 512)
        {
            userAgent = userAgent[..512];
        }

        var deviceName = NormalizeHeaderValue(httpContext.Request.Headers[RefreshTokenCrypto.DeviceNameHeader].FirstOrDefault(), 120);
        var deviceModel = NormalizeHeaderValue(httpContext.Request.Headers[RefreshTokenCrypto.DeviceModelHeader].FirstOrDefault(), 120);
        var osName = NormalizeHeaderValue(httpContext.Request.Headers[RefreshTokenCrypto.DeviceOsHeader].FirstOrDefault(), 60);

        return new RefreshClientMetadata(
            clientPlatform,
            RefreshTokenCrypto.IsMobileClient(clientPlatform),
            deviceId,
            ip,
            userAgent,
            deviceName,
            deviceModel,
            osName);
    }

    private static string? NormalizeHeaderValue(string? rawValue, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(rawValue))
        {
            return null;
        }

        var trimmed = rawValue.Trim();
        return trimmed.Length <= maxLength ? trimmed : trimmed[..maxLength];
    }

    /// <summary>Resolves incoming refresh token from optional JSON body (mobile) or HttpOnly cookie (web).</summary>
    public static async Task<string?> ResolveIncomingTokenAsync(
        HttpContext httpContext,
        string cookieName,
        CancellationToken cancellationToken)
    {
        if (httpContext.Request.HasJsonContentType() &&
            (httpContext.Request.ContentLength is null || httpContext.Request.ContentLength > 0))
        {
            try
            {
                var body = await httpContext.Request.ReadFromJsonAsync<RefreshTokenBody>(
                    new JsonSerializerOptions(JsonSerializerDefaults.Web),
                    cancellationToken);
                if (!string.IsNullOrWhiteSpace(body?.RefreshToken))
                {
                    return body.RefreshToken.Trim();
                }
            }
            catch (JsonException)
            {
                // Ignore empty/malformed optional JSON body and fall back to HttpOnly cookie.
            }
        }

        if (httpContext.Request.Headers.TryGetValue("X-Refresh-Token", out var headerValues))
        {
            var headerToken = headerValues.FirstOrDefault()?.Trim();
            if (!string.IsNullOrWhiteSpace(headerToken))
            {
                return headerToken;
            }
        }

        return httpContext.Request.Cookies.TryGetValue(cookieName, out var cookieValue) &&
               !string.IsNullOrWhiteSpace(cookieValue)
            ? cookieValue.Trim()
            : null;
    }

    /// <summary>
    /// Moves the refresh token into a path-scoped HttpOnly cookie for web browser clients.
    /// Returns <c>true</c> when the caller should omit <c>RefreshToken</c> from the JSON body.
    /// </summary>
    public static bool TryMoveRefreshTokenToCookie(
        HttpContext httpContext,
        string cookieName,
        string cookiePath,
        bool isMobile,
        string? refreshToken,
        DateTimeOffset? refreshExpiresAt)
    {
        if (isMobile || string.IsNullOrWhiteSpace(refreshToken) || !refreshExpiresAt.HasValue)
        {
            return false;
        }

        SetRefreshCookie(httpContext, cookieName, cookiePath, refreshToken, refreshExpiresAt.Value);
        return true;
    }

    /// <summary>Appends a path-scoped HttpOnly refresh token cookie for web browser portals.</summary>
    public static void SetRefreshCookie(
        HttpContext httpContext,
        string cookieName,
        string cookiePath,
        string refreshToken,
        DateTimeOffset expiresAt)
    {
        httpContext.Response.Cookies.Append(
            cookieName,
            refreshToken,
            BuildRefreshCookieOptions(httpContext, cookiePath, expiresAt));
    }

    /// <summary>Deletes the refresh token cookie upon sign-out or revoked refresh.</summary>
    public static void ClearRefreshCookie(
        HttpContext httpContext,
        string cookieName,
        string cookiePath)
    {
        httpContext.Response.Cookies.Delete(
            cookieName,
            BuildRefreshCookieOptions(httpContext, cookiePath));
    }

    private static CookieOptions BuildRefreshCookieOptions(
        HttpContext httpContext,
        string cookiePath,
        DateTimeOffset? expiresAt = null)
    {
        var hostEnvironment = httpContext.RequestServices?.GetService<IHostEnvironment>();
        var isDevelopment = hostEnvironment?.IsDevelopment() ?? false;
        var useCrossSiteCookie = !isDevelopment;

        return new CookieOptions
        {
            HttpOnly = true,
            Secure = useCrossSiteCookie || httpContext.Request.IsHttps,
            SameSite = useCrossSiteCookie ? SameSiteMode.None : SameSiteMode.Lax,
            Path = cookiePath,
            Expires = expiresAt,
            IsEssential = true
        };
    }
}
