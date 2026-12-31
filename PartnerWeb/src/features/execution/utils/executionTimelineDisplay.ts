export function sanitizeExecutionEventNotes(
  rawNotes: string | null | undefined,
  lang: 'ar' | 'en',
): string | null {
  if (!rawNotes?.trim()) return null;
  const trimmed = rawNotes.trim();
  if (lang === 'en') {
    return trimmed.replaceAll('LegalHold', 'legal evidence hold');
  }
  return trimmed
    .replaceAll('LegalHold على جميع الأدلة', 'حفظ قانوني على جميع الأدلة')
    .replaceAll('LegalHold', 'حفظ قانوني للأدلة')
    .replace(/\bOTP\b/g, 'رمز التسليم');
}

export function resolveExecutionEventTitle(
  ev: { eventType: string; eventCode?: string | null; toStatus?: string | null },
  translate: (key: string, defaultValue: string) => string,
): string {
  if (ev.eventType === 'ExceptionReported') {
    return translate(
      `execution:exceptions.codes.${ev.eventCode ?? 'OtherOperationalDelay'}`,
      translate('execution:timeline.events.ExceptionReported', ev.eventType),
    );
  }

  if (ev.toStatus) {
    const statusLabel = translate(`execution:statuses.${ev.toStatus}`, '');
    if (statusLabel) return statusLabel;
  }

  return translate(
    `execution:timeline.events.${ev.eventType}`,
    translate('execution:timeline.events.GenericEvent', ev.eventType),
  );
}

export function formatRtlSafeDriverPlate(plate: string | null | undefined): string | null {
  if (!plate?.trim()) return null;
  return plate.trim();
}
