import { useTranslation } from 'react-i18next';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import {
  formatUtcTimestamp,
  type UiLang,
} from '../../marketplace/utils/marketplaceFormatting.ts';
import {
  resolveExecutionEventTitle,
  sanitizeExecutionEventNotes,
} from '../utils/executionTimelineDisplay.ts';

export interface TimelineEventItem {
  eventId: string;
  eventType: string;
  eventCode?: string | null;
  toStatus?: string | null;
  eventNotes?: string | null;
  occurredAtUtc: string;
}

export interface TripTimelineSectionProps {
  events: TimelineEventItem[];
  lang: UiLang;
}

export function TripTimelineSection({ events, lang }: TripTimelineSectionProps) {
  const { t } = useTranslation(['execution']);

  return (
    <section className="partner-surface-card space-y-3 rounded-[18px] p-5">
      <div className="flex items-center gap-2">
        <h2 className="text-[15.5px] font-extrabold text-ink">
          {t('execution:timeline.title')}
        </h2>
        <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-[11.5px] font-bold text-ink-muted tabular-nums">
          {events.length}
        </span>
      </div>

      {events.length === 0 ? (
        <p className="text-[13px] text-ink-muted">{t('execution:timeline.empty')}</p>
      ) : (
        <ol className="max-w-4xl space-y-2.5 border-s-2 border-line-subtle ps-4">
          {events.map((ev) => {
            const isExc = ev.eventType === 'ExceptionReported';
            const isClaim = ev.eventType === 'PostClosureClaimUpdated';
            const title = resolveExecutionEventTitle(ev, (key, defaultValue) =>
              t(key, { defaultValue }),
            );
            const notes = sanitizeExecutionEventNotes(ev.eventNotes, lang);

            return (
              <li
                key={ev.eventId}
                className={`rounded-[12px] border p-3 ${
                  isExc
                    ? 'border-danger-border bg-danger-soft/40'
                    : isClaim
                      ? 'border-warning-border bg-warning-bg'
                      : 'border-line-subtle bg-surface-subtle'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-ink">{title}</strong>
                    {isExc && (
                      <StatusBadge
                        tone="danger"
                        label={t('execution:milestones.activeExceptionBadge')}
                      />
                    )}
                    {isClaim && (
                      <StatusBadge
                        tone="warning"
                        label={lang === 'en' ? 'Claim' : 'مطالبة'}
                      />
                    )}
                  </div>
                  <bdi dir="ltr" className="text-[12px] font-medium tabular-nums text-ink-muted">
                    {formatUtcTimestamp(ev.occurredAtUtc, lang)}
                  </bdi>
                </div>
                {notes && (
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-secondary">
                    {notes}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
