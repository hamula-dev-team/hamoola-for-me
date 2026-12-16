namespace Hamoola.Modules.Administration.Application.Abstractions;

public interface IAdminPasswordHasher
{
    bool Verify(string password, string passwordHash);
    string Hash(string password);
}
