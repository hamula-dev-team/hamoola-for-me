using System.Net;
using System.Text;
using System.Text.Json;
using Hamoola.Modules.Administration.Domain.Geography;
using Hamoola.Modules.Administration.Infrastructure.ExternalSources;
using Xunit;

namespace Hamoola.UnitTests.Geography;

public sealed class GeoBoundariesCountryAdapterTests
{
    [Fact]
    public async Task FetchCountryBoundaryAsync_CombinesNationalPolygonsAndKeepsProviderMetadata()
    {
        var requests = new List<Uri>();
        var handler = new StubHandler(request =>
        {
            requests.Add(request.RequestUri!);
            var body = requests.Count == 1 ? Metadata("AZE", "ADM0") : NationalFeatures();
            return new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(body, Encoding.UTF8, "application/json") };
        });
        var adapter = new GeoBoundariesAdapter(new StubHttpClientFactory(handler));
        var source = (GeoSource)Activator.CreateInstance(typeof(GeoSource), nonPublic: true)!;

        var result = await adapter.FetchCountryBoundaryAsync(source, "AZ", "AZE", CancellationToken.None);

        Assert.True(result.IsSuccess);
        var fetched = result.Value!;
        Assert.Equal("CC BY 4.0", fetched.LicenseCode);
        Assert.Contains("Sentinel-2", fetched.AttributionText, StringComparison.Ordinal);
        Assert.Equal(2, requests.Count);
        Assert.Contains("/AZE/ADM0/", requests[0].AbsolutePath, StringComparison.Ordinal);
        using var geometry = JsonDocument.Parse(Assert.Single(fetched.Features).GeometryGeoJson);
        Assert.Equal("MultiPolygon", geometry.RootElement.GetProperty("type").GetString());
        Assert.Equal(2, geometry.RootElement.GetProperty("coordinates").GetArrayLength());
        Assert.Equal("AZE", fetched.Features[0].ExternalCode);
    }

    [Fact]
    public async Task FetchCountryBoundaryAsync_RejectsMetadataForAnotherCountryBeforeDownloadingGeometry()
    {
        var requestCount = 0;
        var handler = new StubHandler(_ =>
        {
            requestCount++;
            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(Metadata("USA", "ADM0"), Encoding.UTF8, "application/json"),
            };
        });
        var adapter = new GeoBoundariesAdapter(new StubHttpClientFactory(handler));
        var source = (GeoSource)Activator.CreateInstance(typeof(GeoSource), nonPublic: true)!;

        var result = await adapter.FetchCountryBoundaryAsync(source, "AZ", "AZE", CancellationToken.None);

        Assert.True(result.IsFailure);
        Assert.Equal(1, requestCount);
    }

    private static string Metadata(string iso3, string level) => $$"""
        {
          "boundaryISO":"{{iso3}}",
          "boundaryType":"{{level}}",
          "boundaryID":"{{iso3}}-ADM0-test",
          "boundaryYearRepresented":"2021",
          "boundaryLicense":"CC BY 4.0",
          "boundarySource":"Sentinel-2 10-Meter Land Use/LandCover",
          "boundaryName":"Azerbaijan",
          "gjDownloadURL":"https://github.com/example/country.geojson"
        }
        """;

    private static string NationalFeatures() => """
        {
          "type":"FeatureCollection",
          "features":[
            {"type":"Feature","properties":{},"geometry":{"type":"Polygon","coordinates":[[[1,1],[2,1],[2,2],[1,1]]] }},
            {"type":"Feature","properties":{},"geometry":{"type":"MultiPolygon","coordinates":[[[[4,4],[5,4],[5,5],[4,4]]]]}}
          ]
        }
        """;

    private sealed class StubHttpClientFactory(HttpMessageHandler handler) : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => new(handler, disposeHandler: false);
    }

    private sealed class StubHandler(Func<HttpRequestMessage, HttpResponseMessage> respond) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
            => Task.FromResult(respond(request));
    }
}
