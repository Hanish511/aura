import { ArrowRight, CalendarDays, Clock } from 'lucide-react';
import { formatTime12h, minutesToTime, timeToMinutes } from '../parser/voiceParser';
import type { RoutineAnchors, ScheduleBlock, TodoItem } from '../types/aura';
import { findNextPulseBlock } from '../utils/reminderStatus';

interface DayPulseBentoCardProps {
  anchors: RoutineAnchors;
  todos: TodoItem[];
  blocks: ScheduleBlock[];
  reachHomeOverriddenFrom: string | null;
  onOpenRoutineDrawer: () => void;
  nowMinutes: number;
}

export function DayPulseBentoCard({
  anchors,
  todos,
  blocks,
  reachHomeOverriddenFrom,
  onOpenRoutineDrawer,
  nowMinutes,
}: DayPulseBentoCardProps) {
  const totalTodos = todos.length;
  const completedTodos = todos.filter((t) => t.completed).length;
  const completionPct = totalTodos > 0 ? Math.round((completedTodos / totalTodos) * 100) : 0;

  const pulse = findNextPulseBlock(blocks, todos, nowMinutes);
  const nextBlock = pulse?.block ?? null;
  const pulseStatus = pulse?.timing.status ?? 'none';

  const pulseLabel =
    pulseStatus === 'due'
      ? 'Due now'
      : pulseStatus === 'now'
        ? 'Active now'
        : pulseStatus === 'overdue'
          ? 'Overdue'
          : 'Up next';

  const pulseBoxClass =
    pulseStatus === 'overdue'
      ? 'border-[#DC2626]/30 bg-[#FEF2F2]/70'
      : pulseStatus === 'due'
        ? 'border-[#D97706]/40 bg-[#FFFBEB]/80'
        : 'border-[#2563EB]/20 bg-[#EFF6FF]/65';

  const pulseHeaderClass =
    pulseStatus === 'overdue'
      ? 'text-[#B91C1C]'
      : pulseStatus === 'due'
        ? 'text-[#B45309]'
        : 'text-[#1D4ED8]';

  const studyWindowStart = minutesToTime(
    timeToMinutes(anchors.reachHome) + anchors.freshenUpMinutes,
  );
  const hasShift = Boolean(
    reachHomeOverriddenFrom && reachHomeOverriddenFrom !== anchors.reachHome,
  );

  const todayLabel = new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(new Date());

  return (
    <aside
      aria-label="Daily routine overview"
      className="flex h-full flex-col justify-between rounded-2xl border border-[#E4E0D8] bg-[#FFFFFF] shadow-[0_1px_3px_rgba(20,20,19,0.04)]"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#E4E0D8] px-5 py-3.5">
        <h2 className="text-sm font-semibold tracking-tight text-[#141413]">Daily Routine</h2>
        <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-[#5C5A54]">
          <CalendarDays className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
          <span>{todayLabel}</span>
        </span>
      </div>

      {/* Main Stack */}
      <div className="flex flex-1 flex-col justify-between gap-3 p-5">
        {/* Post-college study window */}
        <div
          className={`rounded-xl border p-4 transition-colors duration-150 ${
            hasShift
              ? 'border-[#D97706]/40 bg-[#FFFBEB]'
              : 'border-[#E4E0D8] bg-[#FAF9F6]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#5C5A54]">Post-college study start</span>
            {hasShift ? (
              <span className="inline-flex items-center rounded-full border border-[#D97706]/35 bg-[#FFFFFF] px-2.5 py-0.5 text-[11px] font-semibold text-[#B45309]">
                Shifted
              </span>
            ) : (
              <button
                type="button"
                onClick={onOpenRoutineDrawer}
                className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] transition-colors"
              >
                Adjust
              </button>
            )}
          </div>

          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-mono text-2xl font-bold tracking-tight tabular-nums text-[#141413]">
              {formatTime12h(studyWindowStart)}
            </span>
            {hasShift && reachHomeOverriddenFrom && (
              <span className="font-mono text-xs tabular-nums text-[#78756E] line-through">
                {formatTime12h(
                  minutesToTime(timeToMinutes(reachHomeOverriddenFrom) + anchors.freshenUpMinutes),
                )}
              </span>
            )}
          </div>

          <p className="mt-1.5 font-mono text-[11px] tabular-nums text-[#5C5A54]">
            Home {formatTime12h(anchors.reachHome)} + {anchors.freshenUpMinutes}m buffer
          </p>
        </div>

        {/* Task Progress */}
        <div className="rounded-xl border border-[#E4E0D8] bg-[#FAF9F6] p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#5C5A54]">Task completion</span>
            <span className="font-mono font-semibold tabular-nums text-[#141413]">
              {completedTodos}/{totalTodos} done
            </span>
          </div>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#ECE8DF]">
            <div
              className="h-full rounded-full bg-[#2563EB] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>

        {/* Next Scheduled Block */}
        <div className={`rounded-xl border px-4 py-3 transition-colors duration-150 ${pulseBoxClass}`}>
          <div className={`flex items-center justify-between text-xs font-medium ${pulseHeaderClass}`}>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{pulseLabel}</span>
            </span>
            {nextBlock && (
              <span className="font-mono font-semibold tabular-nums">
                {formatTime12h(nextBlock.startTime)}
              </span>
            )}
          </div>
          {nextBlock ? (
            <p className="mt-1 truncate text-sm font-semibold text-[#141413]">{nextBlock.title}</p>
          ) : (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-[#5C5A54]">
              <span>Speak a task to schedule today</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}
