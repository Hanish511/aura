import {
  ArrowRight,
  Bell,
  BookOpen,
  CalendarClock,
  CheckSquare,
  Clock,
  Coffee,
  Trash2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { formatCompactTime12h, formatTime12h } from '../parser/voiceParser';
import type { RoutineAnchors, ScheduleBlock, TodoItem } from '../types/aura';
import {
  computeBlockTimingMap,
  type ItemTimingInfo,
  type TimingBadgeStatus,
} from '../utils/reminderStatus';
import { buildTimelineHours, type TimelineEntry } from '../utils/timelineLayout';

interface DailyTimelinePanelProps {
  anchors: RoutineAnchors;
  blocks: ScheduleBlock[];
  todos: TodoItem[];
  reachHomeOverriddenFrom: string | null;
  onDeleteBlock: (id: string) => Promise<void>;
  nowMinutes: number;
}

function formatDurationLabel(minutes: number): string {
  if (minutes >= 60) {
    const hours = minutes / 60;
    return `${Number.isInteger(hours) ? hours : hours.toFixed(1)}h`;
  }
  return `${minutes}m`;
}

function getTimelineTimingBadgeClass(status: TimingBadgeStatus): string {
  switch (status) {
    case 'overdue':
      return 'border-[#DC2626]/30 bg-[#FEE2E2] text-[#B91C1C]';
    case 'due':
      return 'border-[#D97706]/40 bg-[#FEF3C7] text-[#B45309]';
    case 'now':
      return 'border-[#2563EB] bg-[#2563EB] text-[#FFFFFF]';
    case 'up_next':
      return 'border-[#2563EB]/30 bg-[#EFF6FF] text-[#1D4ED8]';
    default:
      return '';
  }
}

function TimelineEntryCard({
  entry,
  timing,
  onDeleteBlock,
}: {
  entry: TimelineEntry;
  timing?: ItemTimingInfo;
  onDeleteBlock: (id: string) => Promise<void>;
}) {
  if (entry.kind === 'anchor') {
    return (
      <motion.div
        layout="position"
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        data-testid={`timeline-entry-${entry.id}`}
        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs transition-colors duration-150 ${
          entry.isShiftedAnchor
            ? 'border-[#D97706]/45 bg-[#FFFBEB] text-[#92400E]'
            : 'border-[#E4E0D8] bg-[#FAF9F6] text-[#141413]'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <CalendarClock
            className={`h-3.5 w-3.5 shrink-0 ${
              entry.isShiftedAnchor ? 'text-[#D97706]' : 'text-[#5C5A54]'
            }`}
            aria-hidden="true"
          />
          <span className="font-semibold text-[#141413]">{entry.title}</span>
          <span aria-hidden="true" className="text-[#C9C4BA]">
            ·
          </span>
          <span
            className={`text-[11px] font-medium ${
              entry.isShiftedAnchor ? 'text-[#B45309]' : 'text-[#78756E]'
            }`}
          >
            {entry.isShiftedAnchor ? 'Shifted Anchor' : 'Routine Anchor'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 font-mono text-xs font-semibold tabular-nums shrink-0">
          {entry.isShiftedAnchor && entry.shiftedFrom && (
            <>
              <span className="text-[#8A867E] line-through">
                {formatTime12h(entry.shiftedFrom)}
              </span>
              <ArrowRight className="h-3 w-3 text-[#D97706]" aria-hidden="true" />
            </>
          )}
          <span className={entry.isShiftedAnchor ? 'text-[#B45309]' : 'text-[#141413]'}>
            {formatTime12h(entry.startTime)}
          </span>
        </div>
      </motion.div>
    );
  }

  if (entry.kind === 'buffer') {
    return (
      <motion.div
        layout="position"
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        data-testid={`timeline-entry-${entry.id}`}
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[#D4CFC5] bg-[#FAF9F6] px-3.5 py-2.5 text-xs text-[#5C5A54]"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Coffee className="h-3.5 w-3.5 shrink-0 text-[#78756E]" aria-hidden="true" />
          <span className="font-medium text-[#141413]">{entry.title}</span>
          <span aria-hidden="true" className="text-[#C9C4BA]">
            ·
          </span>
          <span className="font-mono tabular-nums text-[#5C5A54]">
            {formatDurationLabel(entry.durationMinutes)}
          </span>
        </div>
        <span className="font-mono text-xs tabular-nums text-[#5C5A54] shrink-0">
          {formatTime12h(entry.startTime)}
          {entry.endTime ? ` – ${formatTime12h(entry.endTime)}` : ''}
        </span>
      </motion.div>
    );
  }

  const isReminder = entry.kind === 'reminder';
  const isStudy = entry.kind === 'study';
  const isPointMarker = Boolean(entry.isPointInTime) || entry.durationMinutes === 0;
  const timingStatus = timing?.status ?? 'none';

  if (isPointMarker) {
    const pointHighlightClass =
      timingStatus === 'overdue'
        ? 'border-[#DC2626]/40 bg-[#FEF2F2]/75 hover:border-[#DC2626]/60'
        : timingStatus === 'due'
          ? 'border-[#D97706]/55 bg-[#FFFBEB] hover:border-[#D97706]/75'
          : timingStatus === 'up_next'
            ? 'border-[#2563EB]/45 bg-[#EFF6FF]/60 hover:border-[#2563EB]/65'
            : isReminder
              ? 'border-[#D97706]/35 bg-[#FFFBEB]/65 hover:border-[#D97706]/55'
              : 'border-[#E4E0D8] bg-[#FAF9F6] hover:border-[#2563EB]/35';

    return (
      <motion.div
        layout="position"
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        data-testid={`timeline-entry-${entry.id}`}
        data-timing-status={timingStatus}
        className={`group flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2 shadow-[0_1px_2px_rgba(20,20,19,0.02)] transition-colors duration-150 ${pointHighlightClass}`}
      >
        <div className="flex min-w-0 items-center gap-2 text-xs">
          {isReminder ? (
            <Bell className="h-3.5 w-3.5 shrink-0 text-[#D97706]" aria-hidden="true" />
          ) : (
            <CheckSquare className="h-3.5 w-3.5 shrink-0 text-[#5C5A54]" aria-hidden="true" />
          )}
          <span className="truncate font-semibold text-[#141413]">{entry.title}</span>
          <span
            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold shrink-0 ${
              isReminder
                ? 'border-[#D97706]/30 bg-[#FFFFFF] text-[#B45309]'
                : 'border-[#E4E0D8] bg-[#FFFFFF] text-[#5C5A54]'
            }`}
          >
            {isReminder ? 'Reminder' : 'Action'}
          </span>
          {timing?.label && (
            <span
              data-testid={`timeline-timing-badge-${entry.id}`}
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold shrink-0 tabular-nums ${getTimelineTimingBadgeClass(timingStatus)}`}
            >
              {timing.label}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`font-mono text-xs font-semibold tabular-nums ${
              timingStatus === 'overdue' ? 'text-[#B91C1C]' : 'text-[#141413]'
            }`}
          >
            At {formatTime12h(entry.startTime)}
          </span>
          {entry.deletableBlockId && (
            <button
              type="button"
              onClick={() => void onDeleteBlock(entry.deletableBlockId!)}
              aria-label={`Remove '${entry.title}' from timeline`}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#8A867E] hover:bg-[#FFFBEB] hover:text-[#B45309] active:scale-95 transition-all duration-150"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>
      </motion.div>
    );
  }

  const cardSurfaceClass =
    timingStatus === 'overdue'
      ? 'border-[#DC2626]/35 bg-[#FEF2F2]/55 hover:border-[#DC2626]/55'
      : timingStatus === 'now' || timingStatus === 'up_next'
        ? 'border-[#2563EB]/45 bg-[#EFF6FF]/40 hover:border-[#2563EB]/65'
        : isReminder
          ? 'border-[#D97706]/35 bg-[#FFFFFF] hover:border-[#D97706]/60 hover:bg-[#FFFBEB]/40'
          : isStudy
            ? 'border-[#2563EB]/30 bg-[#FFFFFF] hover:border-[#2563EB]/60 hover:bg-[#EFF6FF]/35'
            : 'border-[#E4E0D8] bg-[#FFFFFF] hover:border-[#2563EB]/40';

  const categoryLabel = isReminder ? 'Reminder' : isStudy ? 'Study Block' : 'Task';
  const timeRangeLabel = isReminder
    ? `At ${formatTime12h(entry.startTime)}`
    : `${formatTime12h(entry.startTime)}${entry.endTime ? ` – ${formatTime12h(entry.endTime)}` : ''}`;

  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      data-testid={`timeline-entry-${entry.id}`}
      data-timing-status={timingStatus}
      className={`group flex items-start justify-between gap-3 rounded-xl border px-4 py-3 shadow-[0_1px_2px_rgba(20,20,19,0.03)] transition-all duration-150 hover:-translate-y-0.5 ${cardSurfaceClass}`}
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
              isReminder
                ? 'border-[#D97706]/30 bg-[#FFFBEB] text-[#B45309]'
                : isStudy
                  ? 'border-[#2563EB]/25 bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'border-[#E4E0D8] bg-[#FAF9F6] text-[#5C5A54]'
            }`}
          >
            {isReminder ? (
              <Bell className="h-3 w-3 shrink-0" aria-hidden="true" />
            ) : isStudy ? (
              <BookOpen className="h-3 w-3 shrink-0" aria-hidden="true" />
            ) : (
              <CheckSquare className="h-3 w-3 shrink-0" aria-hidden="true" />
            )}
            <span>{categoryLabel}</span>
          </span>
          <span
            className={`font-mono font-semibold tabular-nums ${
              timingStatus === 'overdue' ? 'text-[#B91C1C]' : 'text-[#141413]'
            }`}
          >
            {timeRangeLabel}
          </span>
          {!isReminder && entry.durationMinutes > 0 && (
            <>
              <span aria-hidden="true" className="text-[#C9C4BA]">
                ·
              </span>
              <span className="font-mono tabular-nums text-[#5C5A54]">
                {formatDurationLabel(entry.durationMinutes)}
              </span>
            </>
          )}
          {timing?.label && (
            <span
              data-testid={`timeline-timing-badge-${entry.id}`}
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold tabular-nums ${getTimelineTimingBadgeClass(timingStatus)}`}
            >
              {timing.label}
            </span>
          )}
        </div>

        <p className="text-sm font-semibold leading-snug text-[#141413] break-words">
          {entry.title}
        </p>

        {entry.note && <p className="text-xs leading-relaxed text-[#5C5A54]">{entry.note}</p>}
      </div>

      {entry.deletableBlockId && (
        <button
          type="button"
          onClick={() => void onDeleteBlock(entry.deletableBlockId!)}
          aria-label={`Remove '${entry.title}' from timeline`}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#8A867E] hover:bg-[#FFFBEB] hover:text-[#B45309] active:scale-95 transition-all duration-150"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </motion.div>
  );
}

export function DailyTimelinePanel({
  anchors,
  blocks,
  todos,
  reachHomeOverriddenFrom,
  onDeleteBlock,
  nowMinutes,
}: DailyTimelinePanelProps) {
  const hourBuckets = buildTimelineHours(anchors, blocks, reachHomeOverriddenFrom);
  const blockTimingMap = computeBlockTimingMap(blocks, todos, nowMinutes);
  const todayTimedBlocksCount = blocks.filter(
    (b) => b.dayScope !== 'tomorrow' && !b.isPointInTime && b.startTime !== b.endTime,
  ).length;
  const todayMarkersCount = blocks.filter(
    (b) => b.dayScope !== 'tomorrow' && (Boolean(b.isPointInTime) || b.startTime === b.endTime),
  ).length;
  const tomorrowBlocksCount = blocks.filter((b) => b.dayScope === 'tomorrow').length;

  const currentHour = Math.floor(nowMinutes / 60);

  return (
    <section
      aria-labelledby="daily-timeline-heading"
      className="flex flex-col rounded-2xl border border-[#E4E0D8] bg-[#FFFFFF] shadow-[0_1px_3px_rgba(20,20,19,0.04)]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E0D8] px-5 py-4">
        <div>
          <h2 id="daily-timeline-heading" className="text-base font-bold tracking-tight text-[#141413]">
            Today&apos;s Schedule
          </h2>
          <p className="mt-0.5 font-mono text-xs tabular-nums text-[#5C5A54]">
            7:00 AM – 11:30 PM
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E0D8] bg-[#FAF9F6] px-3 py-1 font-mono text-xs font-medium tabular-nums text-[#5C5A54]">
          <Clock className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
          <span>
            {todayTimedBlocksCount} {todayTimedBlocksCount === 1 ? 'block' : 'blocks'}
            {todayMarkersCount > 0
              ? ` · ${todayMarkersCount} ${todayMarkersCount === 1 ? 'marker' : 'markers'}`
              : ''}
          </span>
        </span>
      </div>

      <div className="space-y-1 p-5" data-testid="daily-timeline-track">
        {hourBuckets.map((bucket) => {
          const hasEntries = bucket.entries.length > 0;
          const isCurrentHour = bucket.hour === currentHour;

          return (
            <div
              key={bucket.hour}
              data-testid={`timeline-hour-${bucket.hour}`}
              className={`flex items-start gap-3 sm:gap-4 ${
                hasEntries ? 'min-h-[56px]' : 'min-h-[34px]'
              }`}
            >
              {/* Left Hour Gutter */}
              <div
                className={`w-14 shrink-0 pt-1 text-right font-mono text-[11px] font-medium tabular-nums sm:w-16 ${
                  isCurrentHour ? 'font-bold text-[#2563EB]' : 'text-[#78756E]'
                }`}
              >
                {formatCompactTime12h(bucket.hourHHMM)}
              </div>

              {/* Vertical Rail & Non-Overlapping Event Stack */}
              <div className="relative flex-1 border-l border-[#E4E0D8] pl-3.5 pb-2.5 sm:pl-4">
                <span
                  aria-hidden="true"
                  className={`absolute -left-[4.5px] top-2 h-2 w-2 rounded-full border ${
                    isCurrentHour
                      ? 'border-[#2563EB] bg-[#2563EB]'
                      : hasEntries
                        ? 'border-[#2563EB]/60 bg-[#FFFFFF]'
                        : 'border-[#D4CFC5] bg-[#FFFFFF]'
                  }`}
                />

                {hasEntries ? (
                  <div className="flex flex-col gap-2.5">
                    <AnimatePresence initial={false}>
                      {bucket.entries.map((entry) => (
                        <TimelineEntryCard
                          key={entry.id}
                          entry={entry}
                          timing={blockTimingMap.get(entry.id)}
                          onDeleteBlock={onDeleteBlock}
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                ) : (
                  <div className="h-5 border-b border-dashed border-[#ECE8DF]" />
                )}
              </div>
            </div>
          );
        })}
      </div>

      {tomorrowBlocksCount > 0 && (
        <p className="rounded-b-2xl border-t border-[#E4E0D8] bg-[#FAF9F6] px-5 py-3 text-xs text-[#5C5A54] tabular-nums">
          {tomorrowBlocksCount} {tomorrowBlocksCount === 1 ? 'item' : 'items'} scheduled for tomorrow (shown in Tasks).
        </p>
      )}
    </section>
  );
}
