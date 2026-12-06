using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.UserManagement.Infrastructure.Commercial;

public sealed class CommercialActivityCatalogSeeder(
    UserManagementDbContext dbContext,
    TimeProvider timeProvider)
{
    public async Task SeedAsync(CancellationToken cancellationToken = default)
    {
        var now = timeProvider.GetUtcNow();
        var defaultActivities = new (string Code, string NameAr, string NameEn, CommercialActivityCategory Category)[]
        {
            ("TRN-ROAD-FREIGHT", "نقل البضائع بالشاحنات على الطرق البرية", "Road Freight Transport", CommercialActivityCategory.Transport),
            ("TRN-HEAVY-CARGO", "نقل الحمولات الثقيلة والمعدات", "Heavy Cargo & Equipment Transport", CommercialActivityCategory.Transport),
            ("SHP-DOMESTIC-CARGO", "خدمات الشحن البري الداخلي", "Domestic Land Cargo Shipping", CommercialActivityCategory.Shipping),
            ("LOG-SUPPLY-CHAIN", "الخدمات اللوجستية وإدارة سلاسل الإمداد", "Logistics & Supply Chain Services", CommercialActivityCategory.Logistics),
            ("LOG-FREIGHT-FORWARDING", "تنظيم وتوجيه الشحن اللوجستي", "Freight Forwarding & Logistics Coordination", CommercialActivityCategory.Logistics),
            ("CUS-PORT-HANDLING", "التخليص الجمركي ومناولة البضائع", "Customs Clearance & Cargo Handling", CommercialActivityCategory.CustomsAndHandling),
            ("FRT-DISTRIBUTION", "النقل والتوزيع المبرمج للبضائع", "Scheduled Freight Distribution", CommercialActivityCategory.FreightDistribution)
        };

        var existingCodes = await dbContext.CommercialActivityCatalog
            .Select(x => x.Code)
            .ToListAsync(cancellationToken);

        var existingSet = new HashSet<string>(existingCodes, StringComparer.OrdinalIgnoreCase);
        var added = false;

        foreach (var item in defaultActivities)
        {
            if (existingSet.Contains(item.Code)) continue;

            dbContext.CommercialActivityCatalog.Add(new CommercialActivityCatalog
            {
                Id = Guid.NewGuid(),
                Code = item.Code,
                NameAr = item.NameAr,
                NameEn = item.NameEn,
                Category = item.Category,
                IsEligibleForMerchant = true,
                IsActive = true,
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            });
            added = true;
        }

        if (added)
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
    }
}

