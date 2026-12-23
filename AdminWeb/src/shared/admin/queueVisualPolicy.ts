import type { AdminQueueVisualPolicy } from './types.ts';

export const DEFAULT_QUEUE_VISUAL_POLICY: AdminQueueVisualPolicy = {
  indicatorsEnabled: true,
  availableEnabled: true,
  availableColor: '#10B981',
  inReviewEnabled: true,
  inReviewColor: '#F59E0B',
  rejectedEnabled: true,
  rejectedColor: '#EF4444',
};

export function resolveQueueVisualPolicy(
  policy?: AdminQueueVisualPolicy | null,
): AdminQueueVisualPolicy {
  return {
    indicatorsEnabled: policy?.indicatorsEnabled ?? true,
    availableEnabled: policy?.availableEnabled ?? true,
    availableColor: policy?.availableColor || '#10B981',
    inReviewEnabled: policy?.inReviewEnabled ?? true,
    inReviewColor: policy?.inReviewColor || '#F59E0B',
    rejectedEnabled: policy?.rejectedEnabled ?? true,
    rejectedColor: policy?.rejectedColor || '#EF4444',
  };
}
