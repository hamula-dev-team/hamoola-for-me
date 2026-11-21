
using System.ComponentModel.DataAnnotations;

namespace Hamoola.Identity.Application.DTOs;

public record CompleteRegistrationRequest
{
    [Required(ErrorMessage = "Validation_Required")]
    [MinLength(3, ErrorMessage = "Validation_MinLength")]
    [MaxLength(150, ErrorMessage = "Validation_MaxLength")]
    [Display(Name = "Field_FullName")]
    public string FullName { get; init; } = string.Empty;

    [Required(ErrorMessage = "Validation_Required")]
    [MinLength(8, ErrorMessage = "Validation_MinLength")]
    [Display(Name = "Field_Password")]
    public string Password { get; init; } = string.Empty;

    [Required(ErrorMessage = "Validation_Required")]
    [Compare(nameof(Password), ErrorMessage = "Validation_Compare")]
    [Display(Name = "Field_ConfirmPassword")]
    public string ConfirmPassword { get; init; } = string.Empty;
}
