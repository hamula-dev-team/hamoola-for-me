using Hamoola.Modules.Identity.Domain.Entities;

namespace Hamoola.Modules.Identity.Application.Abstractions;

public interface IPasswordHashingService
{
    string HashPassword(User user, string password);
    bool VerifyPassword(User user, string password, out bool needsRehash);
}
