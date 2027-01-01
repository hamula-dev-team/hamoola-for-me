using System.Buffers.Binary;
using System.Text;
using Hamoola.BuildingBlocks.Storage;
using Xunit;

namespace Hamoola.UnitTests.Storage;

public sealed class ImageMetadataStripperTests
{
    [Fact]
    public void StripLossless_Jpeg_RemovesApp1ExifAndComment_WhilePreservingScanData()
    {
        // SOI + APP0(JFIF) + APP1(Exif) + COM(comment) + SOS(Ls=8, Ns=1, scan bytes) + EOI
        var jpeg = new List<byte>
        {
            0xFF, 0xD8,
            0xFF, 0xE0, 0x00, 0x04, 0x4A, 0x46,
            0xFF, 0xE1, 0x00, 0x06, (byte)'E', (byte)'x', (byte)'i', (byte)'f',
            0xFF, 0xFE, 0x00, 0x04, 0x41, 0x42,
            0xFF, 0xDA, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3F, 0x00, 0x11, 0x22, 0xFF, 0xD9
        };

        var stripped = ImageMetadataStripper.StripLossless(jpeg.ToArray(), "image/jpeg").ToArray();

        Assert.Equal([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x04, 0x4A, 0x46, 0xFF, 0xDA, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3F, 0x00, 0x11, 0x22, 0xFF, 0xD9], stripped);
    }

    [Fact]
    public void TryStripLossless_Jpeg_PreservesOrientationAndAdobeApp14_WhileRemovingGps()
    {
        // Build APP1 Exif with Orientation=6 (Rotate 90 CW) and GPS secret marker trailing in the TIFF block
        var app1 = new List<byte>();
        app1.AddRange("Exif\0\0"u8.ToArray());
        app1.AddRange([(byte)'M', (byte)'M', 0x00, 0x2A, 0x00, 0x00, 0x00, 0x08]); // TIFF header BE
        app1.AddRange([0x00, 0x01]); // 1 IFD entry
        app1.AddRange([0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, 0x06, 0x00, 0x00]); // Orientation = 6
        app1.AddRange([0x00, 0x00, 0x00, 0x00]); // next IFD = 0
        app1.AddRange("GPS-SECRET-33.5138"u8.ToArray());

        var jpeg = new List<byte> { 0xFF, 0xD8 };
        jpeg.AddRange([0xFF, 0xE1]);
        Span<byte> len = stackalloc byte[2];
        BinaryPrimitives.WriteUInt16BigEndian(len, (ushort)(app1.Count + 2));
        jpeg.AddRange(len.ToArray());
        jpeg.AddRange(app1);
        // APP14 Adobe color transform segment (must be preserved for CMYK)
        jpeg.AddRange([0xFF, 0xEE, 0x00, 0x0E]);
        jpeg.AddRange("Adobe"u8.ToArray());
        jpeg.AddRange([0x00, 0x64, 0x00, 0x00, 0x00, 0x00, 0x02]);
        jpeg.AddRange([0xFF, 0xDA, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3F, 0x00, 0x11, 0x22, 0xFF, 0xD9]);

        var ok = ImageMetadataStripper.TryStripLossless(jpeg.ToArray(), "image/jpeg", out var stripped);
        Assert.True(ok);
        var bytes = stripped.ToArray();
        var text = Encoding.ASCII.GetString(bytes);

        Assert.DoesNotContain("GPS-SECRET", text, StringComparison.Ordinal);
        Assert.Contains("Adobe", text, StringComparison.Ordinal);
        // Verify minimal APP1 with Orientation = 6 is present (tag 0x0112, value 0x0006)
        Assert.Contains(new byte[] { 0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, 0x06 }, WindowSlices(bytes, 10));
    }

    [Fact]
    public void TryStripLossless_FailsClosed_OnMalformedJpegPngAndWebP()
    {
        byte[] badJpeg = [0xFF, 0xD8, 0xFF, 0xE1, 0x00, 0x50, 0x45, 0x78]; // truncated APP1
        byte[] truncatedAfterSos = [0xFF, 0xD8, 0xFF, 0xDA, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3F, 0x00, 0x11, 0x22]; // missing EOI
        byte[] malformedSosLen = [0xFF, 0xD8, 0xFF, 0xDA, 0x00, 0x03, 0x01, 0x11, 0xFF, 0xD9]; // invalid Ls != 6 + 2*Ns
        byte[] badPng = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x04]; // missing IHDR/IEND
        byte[] badWebP = "RIFF\x10\x00\x00\x00WEBPEXIF\x04\x00\x00\x00\x01\x02\x03\x04"u8.ToArray(); // no VP8 image chunk
        byte[] badWebPTrailing = "RIFF\x0F\x00\x00\x00WEBPVP8 \x04\x00\x00\x00\x01\x02\x03\x04"u8.ToArray(); // declared size mismatch (leaves orphan bytes)

        Assert.False(ImageMetadataStripper.TryStripLossless(badJpeg, "image/jpeg", out _));
        Assert.False(ImageMetadataStripper.TryStripLossless(truncatedAfterSos, "image/jpeg", out _));
        Assert.False(ImageMetadataStripper.TryStripLossless(malformedSosLen, "image/jpeg", out _));
        Assert.False(ImageMetadataStripper.TryStripLossless(badPng, "image/png", out _));
        Assert.False(ImageMetadataStripper.TryStripLossless(badWebP, "image/webp", out _));
        Assert.False(ImageMetadataStripper.TryStripLossless(badWebPTrailing, "image/webp", out _));
        Assert.Throws<InvalidDataException>(() => ImageMetadataStripper.StripLossless(truncatedAfterSos, "image/jpeg"));
    }

    [Fact]
    public void TryStripLossless_Jpeg_TrimsTrailingPayloadAfterEoi_AndSupportsStuffedFfAndMultiScan()
    {
        // Progressive-style 2-scan JPEG with stuffed 0xFF 0x00, restart marker 0xFF 0xD0, EOI, and trailing secret payload
        var jpeg = new List<byte>
        {
            0xFF, 0xD8,
            0xFF, 0xDA, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3F, 0x00,
            0xAA, 0xFF, 0x00, 0xBB, 0xFF, 0xD0, 0xCC,
            0xFF, 0xDA, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3F, 0x01,
            0x12, 0x34,
            0xFF, 0xD9
        };
        jpeg.AddRange("TRAILING-POLYGLOT"u8.ToArray());

        var ok = ImageMetadataStripper.TryStripLossless(jpeg.ToArray(), "image/jpeg", out var stripped);
        Assert.True(ok);
        var bytes = stripped.ToArray();
        Assert.Equal(0xFF, bytes[^2]);
        Assert.Equal(0xD9, bytes[^1]);
        Assert.DoesNotContain("TRAILING-POLYGLOT", Encoding.ASCII.GetString(bytes), StringComparison.Ordinal);
    }

    [Fact]
    public void TryStripLossless_RealPillowEncodedSamples_StripsSecretsPreservesOrientationAndRejectsTruncation()
    {
        var baselineJpeg = Convert.FromBase64String(
            "/9j/4AAQSkZJRgABAQAAAQABAAD/4QCERXhpZgAATU0AKgAAAAgAAwEPAAIAAAAUAAAAMgESAAMAAAABAAYAAIglAAQAAAABAAAARgAAAABTRUNSRVQtQ0FNRVJBLU1PREVMAAACAAEAAgAAAAJOAAAAAAIABQAAAAMAAABkAAAAAAAAAA8AAAABAAAAFgAAAAEAAAAKAAAAAf/bAEMAAwICAwICAwMDAwQDAwQFCAUFBAQFCgcHBggMCgwMCwoLCw0OEhANDhEOCwsQFhARExQVFRUMDxcYFhQYEhQVFP/bAEMBAwQEBQQFCQUFCRQNCw0UFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFP/AABEIABgAKAMBIgACEQEDEQH/xAAfAAABBQEBAQEBAQAAAAAAAAAAAQIDBAUGBwgJCgv/xAC1EAACAQMDAgQDBQUEBAAAAX0BAgMABBEFEiExQQYTUWEHInEUMoGRoQgjQrHBFVLR8CQzYnKCCQoWFxgZGiUmJygpKjQ1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4eLj5OXm5+jp6vHy8/T19vf4+fr/xAAfAQADAQEBAQEBAQEBAAAAAAAAAQIDBAUGBwgJCgv/xAC1EQACAQIEBAMEBwUEBAABAncAAQIDEQQFITEGEkFRB2FxEyIygQgUQpGhscEJIzNS8BVictEKFiQ04SXxFxgZGiYnKCkqNTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqCg4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2dri4+Tl5ufo6ery8/T19vf4+fr/2gAMAwEAAhEDEQA/APMqKKK/pg/mcKKKKACiiigAooooAKKKKACiiigD/9k=");
        var progressiveJpeg = Convert.FromBase64String(
            "/9j/4AAQSkZJRgABAQAAAQABAAD/4QCERXhpZgAATU0AKgAAAAgAAwEPAAIAAAAUAAAAMgESAAMAAAABAAYAAIglAAQAAAABAAAARgAAAABTRUNSRVQtQ0FNRVJBLU1PREVMAAACAAEAAgAAAAJOAAAAAAIABQAAAAMAAABkAAAAAAAAAA8AAAABAAAAFgAAAAEAAAAKAAAAAf/bAEMABQMEBAQDBQQEBAUFBQYHDAgHBwcHDwsLCQwRDxISEQ8RERMWHBcTFBoVEREYIRgaHR0fHx8TFyIkIh4kHB4fHv/bAEMBBQUFBwYHDggIDh4UERQeHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHv/CABEIABgAKAMBIgACEQEDEQH/xAAVAAEBAAAAAAAAAAAAAAAAAAAABf/EABUBAQEAAAAAAAAAAAAAAAAAAAAG/9oADAMBAAIQAxAAAAGQK2RAAAAA/8QAFBABAAAAAAAAAAAAAAAAAAAAMP/aAAgBAQABBQJ//8QAFBEBAAAAAAAAAAAAAAAAAAAAIP/aAAgBAwEBPwFf/8QAFBEBAAAAAAAAAAAAAAAAAAAAIP/aAAgBAgEBPwFf/8QAFBABAAAAAAAAAAAAAAAAAAAAMP/aAAgBAQAGPwJ//8QAFBABAAAAAAAAAAAAAAAAAAAAMP/aAAgBAQABPyF//9oADAMBAAIAAwAAABAMMMMMP//EABQRAQAAAAAAAAAAAAAAAAAAACD/2gAIAQMBAT8QX//EABQRAQAAAAAAAAAAAAAAAAAAACD/2gAIAQIBAT8QX//EABQQAQAAAAAAAAAAAAAAAAAAADD/2gAIAQEAAT8Qf//Z");
        var metaPng = Convert.FromBase64String(
            "iVBORw0KGgoAAAANSUhEUgAAACgAAAAYCAIAAAAH5iiXAAAAGnRFWHRHUFMtU0VDUkVUADE1LjM2OTQsNDQuMTkxMDTDqFkAAAAZaVRYdEF1dGhvcgAAAAAAU0VDUkVULVNISVBQRVLHRDwAAAAAfGVYSWZNTQAqAAAACAADAQ8AAgAAABQAAAAyARIAAwAAAAEABgAAiCUABAAAAAEAAABGAAAAAFNFQ1JFVC1DQU1FUkEtTU9ERUwAAAIAAQACAAAAAk4AAAAAAgAFAAAAAwAAAGQAAAAAAAAADwAAAAEAAAAWAAAAAQAAAAoAAAABLTQDtgAAAD1JREFUeJztzUEBACAMA7FRDYhFIrL4rgZuDxoDWfvcmqCRtRKDRGZdYoy4yiXGiKtcYoy4yiXGiKvq8/gBKgwBhLWKDwYAAAAASUVORK5CYII=");
        var metaWebp = Convert.FromBase64String(
            "UklGRuAAAABXRUJQVlA4WAoAAAAIAAAAJwAAFwAAVlA4ID4AAACwAwCdASooABgAPlEmkEYjoiGhJWgAcAoJZwB2APwA/AAAWjXvQAD+7gpn//pNGqfj7S3//00UYUx9tAAAAEVYSUZ8AAAATU0AKgAAAAgAAwEPAAIAAAAUAAAAMgESAAMAAAABAAYAAIglAAQAAAABAAAARgAAAABTRUNSRVQtQ0FNRVJBLU1PREVMAAACAAEAAgAAAAJOAAAAAAIABQAAAAMAAABkAAAAAAAAAA8AAAABAAAAFgAAAAEAAAAKAAAAAQ==");

        Assert.True(ImageMetadataStripper.TryStripLossless(baselineJpeg, "image/jpeg", out var cleanBase));
        Assert.DoesNotContain("SECRET-CAMERA-MODEL", Encoding.ASCII.GetString(cleanBase.Span), StringComparison.Ordinal);
        Assert.Contains(new byte[] { 0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, 0x06 }, WindowSlices(cleanBase.ToArray(), 10));
        Assert.Equal([0xFF, 0xD9], cleanBase.Span[^2..].ToArray());

        Assert.True(ImageMetadataStripper.TryStripLossless(progressiveJpeg, "image/jpeg", out var cleanProg));
        Assert.DoesNotContain("SECRET-CAMERA-MODEL", Encoding.ASCII.GetString(cleanProg.Span), StringComparison.Ordinal);
        Assert.Contains(new byte[] { 0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, 0x06 }, WindowSlices(cleanProg.ToArray(), 10));
        Assert.Equal([0xFF, 0xD9], cleanProg.Span[^2..].ToArray());

        // Truncating real baseline JPEG mid-scan MUST fail closed
        Assert.False(ImageMetadataStripper.TryStripLossless(baselineJpeg[..^10], "image/jpeg", out _));
        Assert.False(ImageMetadataStripper.TryStripLossless(progressiveJpeg[..^10], "image/jpeg", out _));

        Assert.True(ImageMetadataStripper.TryStripLossless(metaPng, "image/png", out var cleanPng));
        var pngText = Encoding.ASCII.GetString(cleanPng.Span);
        Assert.DoesNotContain("SECRET-CAMERA-MODEL", pngText, StringComparison.Ordinal);
        Assert.DoesNotContain("GPS-SECRET", pngText, StringComparison.Ordinal);
        Assert.DoesNotContain("SECRET-SHIPPER", pngText, StringComparison.Ordinal);

        Assert.True(ImageMetadataStripper.TryStripLossless(metaWebp, "image/webp", out var cleanWebp));
        var webpText = Encoding.ASCII.GetString(cleanWebp.Span);
        Assert.DoesNotContain("SECRET-CAMERA-MODEL", webpText, StringComparison.Ordinal);
        Assert.DoesNotContain("EXIF", webpText, StringComparison.Ordinal);
        Assert.Equal((uint)(cleanWebp.Length - 8), BinaryPrimitives.ReadUInt32LittleEndian(cleanWebp.Span.Slice(4, 4)));
    }

    [Fact]
    public void StripLossless_Png_RemovesExifAndTextChunks_WhilePreservingIhdrIdatIend()
    {
        var png = new List<byte> { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A };
        AppendPngChunk(png, "IHDR", [0x00, 0x00, 0x00, 0x01]);
        AppendPngChunk(png, "eXIf", [0x45, 0x78, 0x69, 0x66]);
        AppendPngChunk(png, "tEXt", [0x47, 0x50, 0x53]);
        AppendPngChunk(png, "IDAT", [0x78, 0x9C]);
        AppendPngChunk(png, "IEND", []);

        var stripped = ImageMetadataStripper.StripLossless(png.ToArray(), "image/png").ToArray();
        var text = Encoding.ASCII.GetString(stripped);

        Assert.Contains("IHDR", text);
        Assert.Contains("IDAT", text);
        Assert.Contains("IEND", text);
        Assert.DoesNotContain("eXIf", text);
        Assert.DoesNotContain("tEXt", text);
    }

    [Fact]
    public void StripLossless_WebP_RemovesExifAndXmp_AndUpdatesRiffSize()
    {
        var body = new List<byte>();
        body.AddRange("WEBP"u8.ToArray());
        AppendWebPChunk(body, "VP8 ", [0x01, 0x02, 0x03, 0x04]);
        AppendWebPChunk(body, "EXIF", [0xAA, 0xBB, 0xCC]); // odd length + pad
        AppendWebPChunk(body, "XMP ", [0x11, 0x22]);

        var webp = new byte[8 + body.Count];
        "RIFF"u8.CopyTo(webp);
        BinaryPrimitives.WriteUInt32LittleEndian(webp.AsSpan(4, 4), (uint)body.Count);
        body.CopyTo(webp, 8);

        var stripped = ImageMetadataStripper.StripLossless(webp, "image/webp").ToArray();
        var text = Encoding.ASCII.GetString(stripped);

        Assert.Contains("VP8 ", text);
        Assert.DoesNotContain("EXIF", text);
        Assert.DoesNotContain("XMP ", text);
        Assert.Equal((uint)(stripped.Length - 8), BinaryPrimitives.ReadUInt32LittleEndian(stripped.AsSpan(4, 4)));
    }

    private static IEnumerable<byte[]> WindowSlices(byte[] data, int size)
    {
        for (var i = 0; i <= data.Length - size; i++)
        {
            yield return data.Skip(i).Take(size).ToArray();
        }
    }

    private static void AppendPngChunk(List<byte> target, string type, byte[] data)
    {
        Span<byte> len = stackalloc byte[4];
        BinaryPrimitives.WriteUInt32BigEndian(len, (uint)data.Length);
        target.AddRange(len.ToArray());
        target.AddRange(Encoding.ASCII.GetBytes(type));
        target.AddRange(data);
        target.AddRange([0x00, 0x00, 0x00, 0x00]); // dummy CRC
    }

    private static void AppendWebPChunk(List<byte> target, string fourCc, byte[] data)
    {
        target.AddRange(Encoding.ASCII.GetBytes(fourCc));
        Span<byte> len = stackalloc byte[4];
        BinaryPrimitives.WriteUInt32LittleEndian(len, (uint)data.Length);
        target.AddRange(len.ToArray());
        target.AddRange(data);
        if (data.Length % 2 == 1)
        {
            target.Add(0x00);
        }
    }
}
