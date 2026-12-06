namespace Hamoola.BuildingBlocks.Storage;

public sealed class PhysicalStorageOptions
{
    public const string SectionName = "Storage";

    public string RootPath { get; set; } = @"C:\Users\shiha\Desktop\HamoolaStorage\identity-documents";
    public string TempDirectoryName { get; set; } = "temp";
    public long MaxFileSizeBytes { get; set; } = 15 * 1024 * 1024; // 15 MiB
    public long MinFileSizeBytes { get; set; } = 1; // Reject 0 bytes
    public string[] AllowedExtensions { get; set; } = [".jpg", ".jpeg", ".png", ".pdf"];
    public int TempFileRetentionHours { get; set; } = 24;
    public int CleanupIntervalMinutes { get; set; } = 60;
}

