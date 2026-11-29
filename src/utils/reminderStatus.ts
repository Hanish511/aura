import { timeToMinutes } from '../parser/voiceParser.ts';
import type { ScheduleBlock, TodoItem } from '../types/aura.ts';

export type TimingBadgeStatus = 'due' | 'now' | 'overdue' | 'up_next' | 'none';

export interface ItemTimingInfo {
  status: TimingBadgeStatus;
  label: string | null;
  minutesDelta: number | null;
}

export interface DueReminderCandidate {
  key: string;
  id: string;
  title: string;
  scheduledTime: string;
  kindLabel: string;
}

export const REMINDER_HELPER_NOTE =
  'Reminders highlight due items and can play a soft chime while this Aura tab is open — zero API keys or backend services required.';

const NONE_TIMING: ItemTimingInfo = {
  status: 'none',
  label: null,
  minutesDelta: null,
};

const POINT_DUE_GRACE_MINUTES = 5;

export function getCurrentMinutesOfDay(date: Date = new Date()): number {
  return date.getHours() * 60 + date.getMinutes();
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatUpNextLabel(minutesUntil: number): string {
  if (minutesUntil > 0 && minutesUntil <= 60) {
    return `Up Next · ${minutesUntil}m`;
  }
  return 'Up Next';
}

function classifyStartEnd(
  startMin: number,
  durationMinutes: number | null,
  nowMinutes: number,
): { status: Exclude<TimingBadgeStatus, 'up_next'> | 'future'; minutesDelta: number | null } {
  const isDuration = Boolean(durationMinutes && durationMinutes > 0);
  if (isDuration) {
    const endMin = startMin + (durationMinutes ?? 0);
    if (nowMinutes >= startMin && nowMinutes < endMin) {
      return { status: 'now', minutesDelta: 0 };
    }
    if (nowMinutes >= endMin) {
      return { status: 'overdue', minutesDelta: nowMinutes - endMin };
    }
    return { status: 'future', minutesDelta: startMin - nowMinutes };
  }

  if (nowMinutes >= startMin && nowMinutes < startMin + POINT_DUE_GRACE_MINUTES) {
    return { status: 'due', minutesDelta: nowMinutes - startMin };
  }
  if (nowMinutes >= startMin + POINT_DUE_GRACE_MINUTES) {
    return { status: 'overdue', minutesDelta: nowMinutes - startMin };
  }
  return { status: 'future', minutesDelta: startMin - nowMinutes };
}

export function computeTodoTimingMap(
  todos: TodoItem[],
  nowMinutes: number,
): Map<string, ItemTimingInfo> {
  const result = new Map<string, ItemTimingInfo>();
  const futureCandidates: Array<{ id: string; startMin: number }> = [];

  for (const todo of todos) {
    if (todo.completed || todo.dayScope === 'tomorrow' || !todo.scheduledTime) {
      result.set(todo.id, NONE_TIMING);
      continue;
    }

    const startMin = timeToMinutes(todo.scheduledTime);
    const classified = classifyStartEnd(startMin, todo.durationMinutes, nowMinutes);

    if (classified.status === 'now') {
      result.set(todo.id, { status: 'now', label: 'Now', minutesDelta: 0 });
    } else if (classified.status === 'due') {
      result.set(todo.id, {
        status: 'due',
        label: 'Due',
        minutesDelta: classified.minutesDelta,
      });
    } else if (classified.status === 'overdue') {
      result.set(todo.id, {
        status: 'overdue',
        label: 'Overdue',
        minutesDelta: classified.minutesDelta,
      });
    } else {
      futureCandidates.push({ id: todo.id, startMin });
      result.set(todo.id, NONE_TIMING);
    }
  }

  if (futureCandidates.length > 0) {
    const earliestStart = Math.min(...futureCandidates.map((c) => c.startMin));
    const minutesUntil = earliestStart - nowMinutes;
    const upNextLabel = formatUpNextLabel(minutesUntil);
    for (const candidate of futureCandidates) {
      if (candidate.startMin === earliestStart) {
        result.set(candidate.id, {
          status: 'up_next',
          label: upNextLabel,
          minutesDelta: minutesUntil,
        });
      }
    }
  }

  return result;
}

export function computeBlockTimingMap(
  blocks: ScheduleBlock[],
  todos: TodoItem[],
  nowMinutes: number,
): Map<string, ItemTimingInfo> {
  const result = new Map<string, ItemTimingInfo>();
  const completedTodoIds = new Set(todos.filter((t) => t.completed).map((t) => t.id));
  const futureCandidates: Array<{ id: string; startMin: number }> = [];

  for (const block of blocks) {
    if (
      block.dayScope === 'tomorrow' ||
      (block.linkedTodoId && completedTodoIds.has(block.linkedTodoId))
    ) {
      result.set(block.id, NONE_TIMING);
      continue;
    }

    const startMin = timeToMinutes(block.startTime);
    const rawEndMin = timeToMinutes(block.endTime);
    const isPoint = Boolean(block.isPointInTime) || block.startTime === block.endTime;
    const durationMinutes = isPoint ? null : Math.max(0, rawEndMin - startMin);

    const classified = classifyStartEnd(startMin, durationMinutes, nowMinutes);
    if (classified.status === 'now') {
      result.set(block.id, { status: 'now', label: 'Now', minutesDelta: 0 });
    } else if (classified.status === 'due') {
      result.set(block.id, {
        status: 'due',
        label: 'Due',
        minutesDelta: classified.minutesDelta,
      });
    } else if (classified.status === 'overdue') {
      result.set(block.id, {
        status: 'overdue',
        label: 'Overdue',
        minutesDelta: classified.minutesDelta,
      });
    } else {
      futureCandidates.push({ id: block.id, startMin });
      result.set(block.id, NONE_TIMING);
    }
  }

  if (futureCandidates.length > 0) {
    const earliestStart = Math.min(...futureCandidates.map((c) => c.startMin));
    const minutesUntil = earliestStart - nowMinutes;
    const upNextLabel = formatUpNextLabel(minutesUntil);
    for (const candidate of futureCandidates) {
      if (candidate.startMin === earliestStart) {
        result.set(candidate.id, {
          status: 'up_next',
          label: upNextLabel,
          minutesDelta: minutesUntil,
        });
      }
    }
  }

  return result;
}

export function findNextPulseBlock(
  blocks: ScheduleBlock[],
  todos: TodoItem[],
  nowMinutes: number,
): { block: ScheduleBlock; timing: ItemTimingInfo } | null {
  const completedTodoIds = new Set(todos.filter((t) => t.completed).map((t) => t.id));
  const timingMap = computeBlockTimingMap(blocks, todos, nowMinutes);

  const eligible = [...blocks]
    .filter(
      (b) =>
        b.dayScope !== 'tomorrow' &&
        (!b.linkedTodoId || !completedTodoIds.has(b.linkedTodoId)),
    )
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

  if (eligible.length === 0) return null;

  // Prefer active/due right now, then up_next, then overdue fallback
  const activeOrDue = eligible.find((b) => {
    const status = timingMap.get(b.id)?.status;
    return status === 'now' || status === 'due';
  });
  if (activeOrDue) {
    return { block: activeOrDue, timing: timingMap.get(activeOrDue.id) ?? NONE_TIMING };
  }

  const upcoming = eligible.find((b) => timingMap.get(b.id)?.status === 'up_next');
  if (upcoming) {
    return { block: upcoming, timing: timingMap.get(upcoming.id) ?? NONE_TIMING };
  }

  const overdue = eligible.find((b) => timingMap.get(b.id)?.status === 'overdue');
  if (overdue) {
    return { block: overdue, timing: timingMap.get(overdue.id) ?? NONE_TIMING };
  }

  return { block: eligible[0], timing: timingMap.get(eligible[0].id) ?? NONE_TIMING };
}

export function findDueRemindersToFire(
  todos: TodoItem[],
  blocks: ScheduleBlock[],
  nowMinutes: number,
  previousMinutes: number | null,
  firedKeys: Set<string>,
  dateKey: string,
): DueReminderCandidate[] {
  const windowStart =
    previousMinutes === null || previousMinutes === nowMinutes
      ? nowMinutes
      : Math.max(previousMinutes + 1, nowMinutes - 5);

  const dueItems: DueReminderCandidate[] = [];
  const seenTodoOrTitleKeys = new Set<string>();

  for (const todo of todos) {
    if (todo.completed || todo.dayScope === 'tomorrow' || !todo.scheduledTime) {
      continue;
    }
    const startMin = timeToMinutes(todo.scheduledTime);
    if (startMin >= windowStart && startMin <= nowMinutes) {
      seenTodoOrTitleKeys.add(`${todo.id}:${todo.scheduledTime}`);
      const key = `${dateKey}:todo:${todo.id}:${todo.scheduledTime}`;
      if (!firedKeys.has(key)) {
        dueItems.push({
          key,
          id: todo.id,
          title: todo.title,
          scheduledTime: todo.scheduledTime,
          kindLabel:
            todo.kind === 'reminder'
              ? 'Reminder'
              : todo.kind === 'study'
                ? 'Study Block'
                : 'Task',
        });
      }
    }
  }

  const completedTodoIds = new Set(todos.filter((t) => t.completed).map((t) => t.id));
  for (const block of blocks) {
    if (
      block.dayScope === 'tomorrow' ||
      (block.linkedTodoId && completedTodoIds.has(block.linkedTodoId))
    ) {
      continue;
    }
    if (block.linkedTodoId && seenTodoOrTitleKeys.has(`${block.linkedTodoId}:${block.startTime}`)) {
      continue;
    }
    const startMin = timeToMinutes(block.startTime);
    if (startMin >= windowStart && startMin <= nowMinutes) {
      const key = `${dateKey}:block:${block.id}:${block.startTime}`;
      if (!firedKeys.has(key)) {
        dueItems.push({
          key,
          id: block.id,
          title: block.title,
          scheduledTime: block.startTime,
          kindLabel:
            block.type === 'reminder'
              ? 'Reminder'
              : block.type === 'study'
                ? 'Study Block'
                : 'Task',
        });
      }
    }
  }

  return dueItems;
}

export function playSoftReminderChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [
      { freq: 523.25, startOffset: 0, duration: 0.22 }, // C5
      { freq: 659.25, startOffset: 0.14, duration: 0.34 }, // E5
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, now + note.startOffset);

      gain.gain.setValueAtTime(0.0001, now + note.startOffset);
      gain.gain.exponentialRampToValueAtTime(0.055, now + note.startOffset + 0.03);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + note.startOffset + note.duration,
      );

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + note.startOffset);
      osc.stop(now + note.startOffset + note.duration + 0.02);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 800);
  } catch {
    // Web Audio API may be blocked before user gesture; fail silently
  }
}
