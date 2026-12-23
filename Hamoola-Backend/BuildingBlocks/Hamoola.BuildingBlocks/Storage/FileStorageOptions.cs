using System.ComponentModel.DataAnnotations;

namespace Hamoola.BuildingBlocks.Storage;

/// <summary>
/// Configuration options governing local verification file storage bounds and root directory.
/// </summary>
public sealed class FileStorageOptions
{
    public const string SectionName = "FileStorage";

    [Required(AllowEmptyStrings = false)]
    public string RootPath { get; init; } = "App_Data/verification-uploads";

    [Range(1024, 52_428_800)]
    public int MaxFileSizeBytes { get; init; } = 15 * 1024 * 1024;
}
