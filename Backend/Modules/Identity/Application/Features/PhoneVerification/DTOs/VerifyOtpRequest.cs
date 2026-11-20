
using System.ComponentModel.DataAnnotations;

namespace Hamoola.Identity.Application.DTOs;

public record VerifyOtpRequest
{
    [Required(ErrorMessage = "Validation_Required")]
    [Phone(ErrorMessage = "Validation_InvalidPhoneNumber")]
    [Display(Name = "Field_PhoneNumber")]
    public string PhoneNumber { get; init; } = string.Empty;

    [Required(ErrorMessage = "Validation_Required")]
    [StringLength(6, MinimumLength = 6, ErrorMessage = "Validation_StringLength")]
    [RegularExpression(@"^\d{6}$", ErrorMessage = "Validation_InvalidOtp")]
    [Display(Name = "Field_OtpCode")]
    public string Code { get; init; } = string.Empty;
}
