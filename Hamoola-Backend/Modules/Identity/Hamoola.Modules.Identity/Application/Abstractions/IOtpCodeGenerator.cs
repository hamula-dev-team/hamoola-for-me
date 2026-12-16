namespace Hamoola.Modules.Identity.Application.Abstractions;

public interface IOtpCodeGenerator
{
    string GenerateNumericCode(int length);
    string ComputeHash(Guid otpId, string code);
    bool VerifyHash(Guid otpId, string providedCode, string expectedHash);
}
