using System.Buffers.Binary;

namespace Hamoola.BuildingBlocks.Storage;

/// <summary>
/// Losslessly strips sensitive metadata (EXIF, GPS, XMP, comments) from JPEG, PNG, and WebP payloads
/// without re-encoding or degrading image pixels.
/// </summary>
public static class ImageMetadataStripper
{
    private static ReadOnlySpan<byte> PngSignature => [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];

    public static ReadOnlyMemory<byte> StripLossless(ReadOnlyMemory<byte> content, string normalizedMimeType)
    {
        var span = content.Span;
        var stripped = normalizedMimeType switch
        {
            "image/jpeg" => StripJpeg(span),
            "image/png" => StripPng(span),
            "image/webp" => StripWebP(span),
            _ => null
        };

        return stripped is { Length: > 0 } ? stripped : content;
    }

    private static byte[]? StripJpeg(ReadOnlySpan<byte> data)
    {
        if (data.Length < 4 || data[0] != 0xFF || data[1] != 0xD8)
        {
            return null;
        }

        using var output = new MemoryStream(data.Length);
        output.Write(data[..2]);

        var i = 2;
        while (i < data.Length)
        {
            if (data[i] != 0xFF)
            {
                return null;
            }

            while (i < data.Length && data[i] == 0xFF)
            {
                i++;
            }

            if (i >= data.Length)
            {
                break;
            }

            var marker = data[i++];

            if (marker == 0xD9) // EOI
            {
                output.WriteByte(0xFF);
                output.WriteByte(0xD9);
                return output.ToArray();
            }

            if (marker == 0xDA) // SOS: copy marker + remaining scan bytes verbatim
            {
                output.WriteByte(0xFF);
                output.WriteByte(0xDA);
                output.Write(data[i..]);
                return output.ToArray();
            }

            if (marker is >= 0xD0 and <= 0xD7 or 0x01 or 0x00)
            {
                output.WriteByte(0xFF);
                output.WriteByte(marker);
                continue;
            }

            if (i + 2 > data.Length)
            {
                return null;
            }

            var segLen = BinaryPrimitives.ReadUInt16BigEndian(data.Slice(i, 2));
            if (segLen < 2 || i + segLen > data.Length)
            {
                return null;
            }

            // Strip APP1 (EXIF/XMP), APP3..APP15, and COM (0xFE)
            var shouldStrip = marker == 0xE1 || (marker is >= 0xE3 and <= 0xEF) || marker == 0xFE;
            if (!shouldStrip)
            {
                output.WriteByte(0xFF);
                output.WriteByte(marker);
                output.Write(data.Slice(i, segLen));
            }

            i += segLen;
        }

        return output.ToArray();
    }

    private static byte[]? StripPng(ReadOnlySpan<byte> data)
    {
        if (data.Length < 8 || !data[..8].SequenceEqual(PngSignature))
        {
            return null;
        }

        using var output = new MemoryStream(data.Length);
        output.Write(data[..8]);

        var i = 8;
        while (i + 12 <= data.Length)
        {
            var chunkLen = BinaryPrimitives.ReadUInt32BigEndian(data.Slice(i, 4));
            var totalChunkBytes = 12L + chunkLen;
            if (i + totalChunkBytes > data.Length)
            {
                return null;
            }

            var chunkType = data.Slice(i + 4, 4);
            var isMetadata =
                chunkType.SequenceEqual("eXIf"u8) ||
                chunkType.SequenceEqual("tEXt"u8) ||
                chunkType.SequenceEqual("iTXt"u8) ||
                chunkType.SequenceEqual("zTXt"u8) ||
                chunkType.SequenceEqual("tIME"u8);

            if (!isMetadata)
            {
                output.Write(data.Slice(i, (int)totalChunkBytes));
            }

            i += (int)totalChunkBytes;

            if (chunkType.SequenceEqual("IEND"u8))
            {
                return output.ToArray();
            }
        }

        return null;
    }

    private static byte[]? StripWebP(ReadOnlySpan<byte> data)
    {
        if (data.Length < 12 ||
            !data[..4].SequenceEqual("RIFF"u8) ||
            !data.Slice(8, 4).SequenceEqual("WEBP"u8))
        {
            return null;
        }

        using var body = new MemoryStream(data.Length);
        body.Write("WEBP"u8);

        var i = 12;
        while (i + 8 <= data.Length)
        {
            var fourCc = data.Slice(i, 4);
            var chunkSize = BinaryPrimitives.ReadUInt32LittleEndian(data.Slice(i + 4, 4));
            var paddedSize = (long)chunkSize + (chunkSize % 2 == 1 ? 1 : 0);
            if (i + 8 + paddedSize > data.Length)
            {
                return null;
            }

            var isMetadata =
                fourCc.SequenceEqual("EXIF"u8) ||
                fourCc.SequenceEqual("XMP "u8);

            if (!isMetadata)
            {
                var slice = data.Slice(i, 8 + (int)paddedSize);
                if (fourCc.SequenceEqual("VP8X"u8) && chunkSize >= 1)
                {
                    var vp8x = slice.ToArray();
                    // Clear EXIF (bit 3 = 0x08) and XMP (bit 2 = 0x04) flags in VP8X header
                    vp8x[8] = (byte)(vp8x[8] & ~0x0C);
                    body.Write(vp8x);
                }
                else
                {
                    body.Write(slice);
                }
            }

            i += 8 + (int)paddedSize;
        }

        var bodyBytes = body.ToArray();
        var result = new byte[8 + bodyBytes.Length];
        "RIFF"u8.CopyTo(result);
        BinaryPrimitives.WriteUInt32LittleEndian(result.AsSpan(4, 4), (uint)bodyBytes.Length);
        bodyBytes.CopyTo(result.AsSpan(8));
        return result;
    }
}
