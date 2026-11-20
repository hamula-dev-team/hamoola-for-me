using Microsoft.AspNetCore.Identity;

namespace Hamoola.Identity.Infrastructure;

public class ApplicationUser : IdentityUser<Guid>
{
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public bool IsEnabled { get; set; } = true;
}
