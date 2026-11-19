
using System.ComponentModel.DataAnnotations;
using Hamoola.Identity.Domain.Enums;

namespace Hamoola.Identity.Application.DTOs;

public record RegisterRequest
{
    [Required(ErrorMessage = "Validation_Required")]
    [EnumDataType(typeof(AccountType), ErrorMessage = "Validation_InvalidAccountType")]
    [Display(Name = "Field_AccountType")]
    public AccountType AccountType { get; init; }

    [Required(ErrorMessage = "Validation_Required")]
    [Phone(ErrorMessage = "Validation_InvalidPhoneNumber")]
    [Display(Name = "Field_PhoneNumber")]
    public string PhoneNumber { get; init; } = string.Empty;
}
