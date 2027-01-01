using System.Buffers.Binary;

namespace Hamoola.BuildingBlocks.Storage;

/// <summary>
/// Losslessly strips sensitive metadata (EXIF, GPS, XMP, comments) from JPEG, PNG, and WebP payloads
/// without re-encoding or degrading image pixels. Preserves Adobe APP14 (CMYK color transform) and
/// reconstructs a minimal 26-byte orientation-only EXIF segment (tag 0x0112) when present.
/// Fails closed on malformed headers/chunks.
/// </summary>
public static class ImageMetadataStripper
{
    private static ReadOnlySpan<byte> PngSignature => [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
    private static ReadOnlySpan<byte> ExifPrefix => "Exif\0\0"u8;

    public static bool TryStripLossless(
        ReadOnlyMemory<byte> content,
        string normalizedMimeType,
        out ReadOnlyMemory<byte> stripped)
    {
        var span = content.Span;
        byte[]? result;
        switch (normalizedMimeType)
        {
            case "image/jpeg":
                result = StripJpeg(span);
                break;
            case "image/png":
                result = StripPng(span);
                break;
            case "image/webp":
                result = StripWebP(span);
                break;
            default:
                stripped = content;
                return true;
        }

        if (result is { Length: > 0 })
        {
            stripped = result;
            return true;
        }

        stripped = default;
        return false;
    }

    public static ReadOnlyMemory<byte> StripLossless(ReadOnlyMemory<byte> content, string normalizedMimeType)
    {
        if (TryStripLossless(content, normalizedMimeType, out var stripped))
        {
            return stripped;
        }

        throw new InvalidDataException("Malformed or corrupted image payload.");
    }

    private static byte[]? StripJpeg(ReadOnlySpan<byte> data)
    {
        if (data.Length < 4 || data[0] != 0xFF || data[1] != 0xD8)
        {
            return null;
        }

        using var output = new MemoryStream(data.Length);
        output.Write(data[..2]);
        ushort? preservedOrientation = null;
        var hasSos = false;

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
                if (!hasSos)
                {
                    return null;
                }
                output.WriteByte(0xFF);
                output.WriteByte(0xD9);
                return output.ToArray();
            }

            if (marker == 0xDA) // SOS: validate header length, support progressive scans, and require valid EOI
            {
                if (i + 2 > data.Length)
                {
                    return null;
                }
                var sosLen = BinaryPrimitives.ReadUInt16BigEndian(data.Slice(i, 2));
                if (sosLen < 6 || i + sosLen > data.Length)
                {
                    return null;
                }

                var numComponents = data[i + 2];
                var expectedSosLen = 6 + (2 * numComponents);
                if (numComponents == 0 || sosLen != expectedSosLen)
                {
                    return null;
                }

                if (!hasSos)
                {
                    hasSos = true;
                    if (preservedOrientation is >= 1 and <= 8 and not 1)
                    {
                        WriteMinimalOrientationApp1(output, preservedOrientation.Value);
                    }
                }

                output.WriteByte(0xFF);
                output.WriteByte(0xDA);
                output.Write(data.Slice(i, sosLen));
                i += sosLen;

                // Copy entropy-coded scan bytes until next non-stuffed, non-restart marker.
                var foundNextMarker = false;
                while (i < data.Length)
                {
                    var b = data[i++];
                    output.WriteByte(b);
                    if (b != 0xFF)
                    {
                        continue;
                    }

                    while (i < data.Length && data[i] == 0xFF)
                    {
                        output.WriteByte(0xFF);
                        i++;
                    }

                    if (i >= data.Length)
                    {
                        // Truncated scan stream ending at 0xFF without EOI
                        return null;
                    }

                    var nextMarker = data[i++];
                    if (nextMarker == 0x00 || nextMarker is >= 0xD0 and <= 0xD7)
                    {
                        output.WriteByte(nextMarker);
                        continue;
                    }

                    if (nextMarker == 0xD9) // EOI: valid end of JPEG; discard any trailing bytes/polyglots
                    {
                        output.WriteByte(0xD9);
                        return output.ToArray();
                    }

                    // Progressive/multi-scan JPEG: rewind onto marker byte so outer loop handles next segment
                    output.SetLength(output.Length - 1);
                    i -= 2;
                    foundNextMarker = true;
                    break;
                }

                if (!foundNextMarker)
                {
                    // Reached EOF inside entropy-coded scan without EOI
                    return null;
                }
                continue;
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

            if (marker == 0xE1 && preservedOrientation is null)
            {
                var payload = data.Slice(i + 2, segLen - 2);
                preservedOrientation = TryReadExifOrientation(payload);
            }

            // Strip APP1 (EXIF/XMP), APP3..APP13, APP15, and COM (0xFE). Preserve APP0 (JFIF), APP2 (ICC), APP14 (Adobe CMYK).
            var shouldStrip =
                marker == 0xE1
                || (marker is >= 0xE3 and <= 0xED)
                || marker == 0xEF
                || marker == 0xFE;

            if (!shouldStrip)
            {
                output.WriteByte(0xFF);
                output.WriteByte(marker);
                output.Write(data.Slice(i, segLen));
            }

            i += segLen;
        }

        // Reaching end without SOS/EOI means truncated JPEG header.
        return null;
    }

    private static ushort? TryReadExifOrientation(ReadOnlySpan<byte> payload)
    {
        if (payload.Length < 20 || !payload[..6].SequenceEqual(ExifPrefix))
        {
            return null;
        }

        var tiff = payload[6..];
        if (tiff.Length < 14)
        {
            return null;
        }

        var littleEndian = tiff[0] == (byte)'I' && tiff[1] == (byte)'I';
        var bigEndian = tiff[0] == (byte)'M' && tiff[1] == (byte)'M';
        if (!littleEndian && !bigEndian)
        {
            return null;
        }

        var magic = littleEndian
            ? BinaryPrimitives.ReadUInt16LittleEndian(tiff.Slice(2, 2))
            : BinaryPrimitives.ReadUInt16BigEndian(tiff.Slice(2, 2));
        if (magic != 0x002A)
        {
            return null;
        }

        var ifdOffset = littleEndian
            ? BinaryPrimitives.ReadUInt32LittleEndian(tiff.Slice(4, 4))
            : BinaryPrimitives.ReadUInt32BigEndian(tiff.Slice(4, 4));
        if (ifdOffset > tiff.Length - 2)
        {
            return null;
        }

        var entryCount = littleEndian
            ? BinaryPrimitives.ReadUInt16LittleEndian(tiff.Slice((int)ifdOffset, 2))
            : BinaryPrimitives.ReadUInt16BigEndian(tiff.Slice((int)ifdOffset, 2));

        var pos = (int)ifdOffset + 2;
        for (var idx = 0; idx < entryCount && pos + 12 <= tiff.Length; idx++, pos += 12)
        {
            var tag = littleEndian
                ? BinaryPrimitives.ReadUInt16LittleEndian(tiff.Slice(pos, 2))
                : BinaryPrimitives.ReadUInt16BigEndian(tiff.Slice(pos, 2));
            if (tag != 0x0112)
            {
                continue;
            }

            var type = littleEndian
                ? BinaryPrimitives.ReadUInt16LittleEndian(tiff.Slice(pos + 2, 2))
                : BinaryPrimitives.ReadUInt16BigEndian(tiff.Slice(pos + 2, 2));
            var count = littleEndian
                ? BinaryPrimitives.ReadUInt32LittleEndian(tiff.Slice(pos + 4, 4))
                : BinaryPrimitives.ReadUInt32BigEndian(tiff.Slice(pos + 4, 4));
            if (type != 3 || count != 1) // SHORT, count 1
            {
                return null;
            }

            var value = littleEndian
                ? BinaryPrimitives.ReadUInt16LittleEndian(tiff.Slice(pos + 8, 2))
                : BinaryPrimitives.ReadUInt16BigEndian(tiff.Slice(pos + 8, 2));
            return value is >= 1 and <= 8 ? value : null;
        }

        return null;
    }

    private static void WriteMinimalOrientationApp1(Stream output, ushort orientation)
    {
        // Marker (2) + Length (2) + "Exif\0\0" (6) + TIFF header (8) + IFD count (2) + 1 entry (12) + next IFD (4)
        Span<byte> seg = stackalloc byte[36];
        seg[0] = 0xFF;
        seg[1] = 0xE1;
        BinaryPrimitives.WriteUInt16BigEndian(seg.Slice(2, 2), 34); // segment length excluding marker
        ExifPrefix.CopyTo(seg.Slice(4, 6));
        seg[10] = (byte)'M';
        seg[11] = (byte)'M';
        BinaryPrimitives.WriteUInt16BigEndian(seg.Slice(12, 2), 0x002A);
        BinaryPrimitives.WriteUInt32BigEndian(seg.Slice(14, 4), 8); // IFD0 offset
        BinaryPrimitives.WriteUInt16BigEndian(seg.Slice(18, 2), 1); // 1 tag
        BinaryPrimitives.WriteUInt16BigEndian(seg.Slice(20, 2), 0x0112); // Orientation
        BinaryPrimitives.WriteUInt16BigEndian(seg.Slice(22, 2), 3); // SHORT
        BinaryPrimitives.WriteUInt32BigEndian(seg.Slice(24, 4), 1); // count = 1
        BinaryPrimitives.WriteUInt16BigEndian(seg.Slice(28, 2), orientation);
        seg[30] = 0;
        seg[31] = 0;
        BinaryPrimitives.WriteUInt32BigEndian(seg.Slice(32, 4), 0); // next IFD = 0
        output.Write(seg);
    }

    private static byte[]? StripPng(ReadOnlySpan<byte> data)
    {
        if (data.Length < 8 || !data[..8].SequenceEqual(PngSignature))
        {
            return null;
        }

        using var output = new MemoryStream(data.Length);
        output.Write(data[..8]);

        var hasIhdr = false;
        var hasIdat = false;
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
            if (chunkType.SequenceEqual("IHDR"u8))
            {
                hasIhdr = true;
            }
            else if (chunkType.SequenceEqual("IDAT"u8))
            {
                hasIdat = true;
            }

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
                return hasIhdr && hasIdat ? output.ToArray() : null;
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

        var declaredRiffSize = BinaryPrimitives.ReadUInt32LittleEndian(data.Slice(4, 4));
        if (declaredRiffSize + 8L > data.Length || declaredRiffSize < 4)
        {
            return null;
        }

        using var bodyBytes = new MemoryStream(data.Length);
        bodyBytes.Write("WEBP"u8);

        var riffEnd = (int)(declaredRiffSize + 8L);
        var hasImageChunk = false;
        var i = 12;
        while (i + 8 <= riffEnd)
        {
            var fourCc = data.Slice(i, 4);
            var chunkSize = BinaryPrimitives.ReadUInt32LittleEndian(data.Slice(i + 4, 4));
            var paddedSize = (long)chunkSize + (chunkSize % 2 == 1 ? 1 : 0);
            if (i + 8 + paddedSize > riffEnd)
            {
                return null;
            }

            if (fourCc.SequenceEqual("VP8 "u8) || fourCc.SequenceEqual("VP8L"u8) || fourCc.SequenceEqual("VP8X"u8))
            {
                hasImageChunk = true;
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
                    bodyBytes.Write(vp8x);
                }
                else
                {
                    bodyBytes.Write(slice);
                }
            }

            i += 8 + (int)paddedSize;
        }

        if (!hasImageChunk || i != riffEnd)
        {
            return null;
        }

        var resultBody = bodyBytes.ToArray();
        var result = new byte[8 + resultBody.Length];
        "RIFF"u8.CopyTo(result);
        BinaryPrimitives.WriteUInt32LittleEndian(result.AsSpan(4, 4), (uint)resultBody.Length);
        resultBody.CopyTo(result.AsSpan(8));
        return result;
    }
}
