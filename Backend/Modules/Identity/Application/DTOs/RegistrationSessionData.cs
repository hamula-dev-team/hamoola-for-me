
using Hamoola.Identity.Domain.Enums;

namespace Hamoola.Identity.Application.DTOs;

public record RegistrationSessionData(
    string PhoneNumber,
    AccountType AccountType,
    DateTime ExpiresAt
);
