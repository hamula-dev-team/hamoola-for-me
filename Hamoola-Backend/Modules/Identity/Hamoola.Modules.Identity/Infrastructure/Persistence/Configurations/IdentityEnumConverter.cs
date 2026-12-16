using Hamoola.Modules.Identity.Domain.Enums;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence.Configurations;

internal sealed class IdentityEnumConverter<TEnum>() : ValueConverter<TEnum, string>(
    v => IdentityEnumCodec.ToDatabaseValue(v),
    v => IdentityEnumCodec.ParseFromDatabase<TEnum>(v))
    where TEnum : struct, Enum;
