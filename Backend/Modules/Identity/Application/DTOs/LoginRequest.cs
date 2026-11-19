
using System.ComponentModel.DataAnnotations;

namespace Hamoola.Identity.Application.DTOs;

public record LoginRequest(
    [Required(ErrorMessage = "Validation_Required")]
    [Phone(ErrorMessage = "Validation_InvalidPhoneNumber")]
    [Display(Name = "Field_PhoneNumber")]
    string PhoneNumber,

    [Required(ErrorMessage = "Validation_Required")]
    [Display(Name = "Field_Password")]
    string Password
);
