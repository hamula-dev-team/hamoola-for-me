import type { AdminApiResult } from './httpClient.ts';

/**
 * Resolves a human-facing localized message from a structured `AdminApiResult`,
 * preferring server-localized `message` and falling back to centralized `common:errors.*` keys.
 */
export function resolveApiErrorMessage<T>(
  res: Pick<AdminApiResult<T>, 'message' | 'fallbackKey'>,
  translate: (key: string) => string,
): string {
  if (res.message && res.message.trim().length > 0) {
    return res.message;
  }
  if (res.fallbackKey) {
    return translate(res.fallbackKey);
  }
  return translate('common:errors.unknown');
}
