import { createApiClient } from '../../../shared/api/httpClient.ts';
import type {
  ResolveSafetyReviewPayload,
  SafetyReviewDetailDto,
  SafetyReviewItemDto,
} from '../types/safetyReview.types.ts';

const requestJson = createApiClient('/api/v1/admin/safety-reviews');

export const safetyReviewApi = {
  list(
    params?: { status?: string; priority?: string; targetType?: string },
    signal?: AbortSignal,
  ): Promise<SafetyReviewItemDto[]> {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.priority) qs.set('priority', params.priority);
    if (params?.targetType) qs.set('targetType', params.targetType);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return requestJson<SafetyReviewItemDto[]>(suffix || '/', { signal });
  },

  getDetail(reviewId: string, signal?: AbortSignal): Promise<SafetyReviewDetailDto> {
    return requestJson<SafetyReviewDetailDto>(`/${encodeURIComponent(reviewId)}`, { signal });
  },

  resolve(
    reviewId: string,
    payload: ResolveSafetyReviewPayload,
  ): Promise<SafetyReviewDetailDto> {
    return requestJson<SafetyReviewDetailDto>(`/${encodeURIComponent(reviewId)}/resolve`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
