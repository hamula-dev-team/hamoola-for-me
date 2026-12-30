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
        // SOI + APP0(JFIF) + APP1(Exif) + COM(comment) + SOS(scan bytes) + EOI
        var jpeg = new List<byte>
        {
            0xFF, 0xD8,
            0xFF, 0xE0, 0x00, 0x04, 0x4A, 0x46,
            0xFF, 0xE1, 0x00, 0x06, (byte)'E', (byte)'x', (byte)'i', (byte)'f',
            0xFF, 0xFE, 0x00, 0x04, 0x41, 0x42,
            0xFF, 0xDA, 0x00, 0x03, 0x01, 0x11, 0x22, 0xFF, 0xD9
        };

        var stripped = ImageMetadataStripper.StripLossless(jpeg.ToArray(), "image/jpeg").ToArray();

        Assert.DoesNotContain(Encoding.ASCII.GetBytes("Exif")[0], stripped.Skip(2).Take(12));
        Assert.Equal([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x04, 0x4A, 0x46, 0xFF, 0xDA, 0x00, 0x03, 0x01, 0x11, 0x22, 0xFF, 0xD9], stripped);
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
