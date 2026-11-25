using Hamoola.Administration.Application.DTOs;
using Hamoola.BuildingBlocks.Responses;

namespace Hamoola.Administration.Application.Interfaces;

public interface IVerificationQueueService
{
    Task<PagedResult<VerificationQueueItemDto>> GetQueueAsync(
        VerificationQueueFilter filter,
        CancellationToken cancellationToken = default);
}

