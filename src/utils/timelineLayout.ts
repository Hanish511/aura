import { minutesToTime, timeToMinutes } from '../parser/voiceParser.ts';
import type { RoutineAnchors, ScheduleBlock } from '../types/aura.ts';

export type TimelineEntryKind = 'anchor' | 'buffer' | 'study' | 'reminder' | 'task';

export interface TimelineEntry {
  id: string;
  kind: TimelineEntryKind;
  title: string;
  startTime: string; // HH:mm
  endTime: string | null; // HH:mm
  startMinutes: number;
  endMinutes: number;
  durationMinutes: number;
  isPointInTime?: boolean;
  note?: string | null;
  isShiftedAnchor?: boolean;
  shiftedFrom?: string | null;
  deletableBlockId?: string;
}

export interface TimelineHourBucket {
  hour: number; // 7..23
  hourHHMM: string;
  entries: TimelineEntry[];
}

const KIND_PRIORITY: Record<TimelineEntryKind, number> = {
  anchor: 0,
  buffer: 1,
  study: 2,
  task: 3,
  reminder: 4,
};

export function buildTimelineHours(
  anchors: RoutineAnchors,
  blocks: ScheduleBlock[],
  reachHomeOverriddenFrom: string | null = null,
): TimelineHourBucket[] {
  const entries: TimelineEntry[] = [];

  const reachHomeShifted = Boolean(
    reachHomeOverriddenFrom && reachHomeOverriddenFrom !== anchors.reachHome,
  );

  const anchorDefs: Array<{
    key: string;
    title: string;
    time: string;
    shifted?: boolean;
    shiftedFrom?: string | null;
  }> = [
    { key: 'wake', title: 'Wake up', time: anchors.wake },
    { key: 'college', title: 'College begins', time: anchors.college },
    {
      key: 'reachHome',
      title: 'Reach home',
      time: anchors.reachHome,
      shifted: reachHomeShifted,
      shiftedFrom: reachHomeShifted ? reachHomeOverriddenFrom : null,
    },
    { key: 'sleep', title: 'Sleep target', time: anchors.sleep },
  ];

  for (const a of anchorDefs) {
    const mins = timeToMinutes(a.time);
    entries.push({
      id: `anchor-${a.key}`,
      kind: 'anchor',
      title: a.title,
      startTime: a.time,
      endTime: null,
      startMinutes: mins,
      endMinutes: mins,
      durationMinutes: 0,
      isShiftedAnchor: Boolean(a.shifted),
      shiftedFrom: a.shiftedFrom ?? null,
    });
  }

  if (anchors.freshenUpMinutes > 0) {
    const startMins = timeToMinutes(anchors.reachHome);
    const endMins = startMins + anchors.freshenUpMinutes;
    entries.push({
      id: 'buffer-freshen-up',
      kind: 'buffer',
      title: 'Freshen-up buffer',
      startTime: anchors.reachHome,
      endTime: minutesToTime(endMins),
      startMinutes: startMins,
      endMinutes: endMins,
      durationMinutes: anchors.freshenUpMinutes,
      note: 'Transition before study block',
    });
  }

  const todayBlocks = blocks.filter((b) => b.dayScope !== 'tomorrow');
  for (const b of todayBlocks) {
    const startMins = timeToMinutes(b.startTime);
    const rawEndMins = timeToMinutes(b.endTime);
    const isPointInTime = Boolean(b.isPointInTime) || b.startTime === b.endTime;
    const endMins = isPointInTime
      ? startMins
      : rawEndMins > startMins
        ? rawEndMins
        : startMins + 30;
    entries.push({
      id: b.id,
      kind: b.type,
      title: b.title,
      startTime: b.startTime,
      endTime: isPointInTime ? null : b.endTime,
      startMinutes: startMins,
      endMinutes: endMins,
      durationMinutes: isPointInTime ? 0 : endMins - startMins,
      isPointInTime,
      note: b.note ?? null,
      deletableBlockId: b.id,
    });
  }

  entries.sort((a, b) => {
    if (a.startMinutes !== b.startMinutes) {
      return a.startMinutes - b.startMinutes;
    }
    const prioDiff = KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind];
    if (prioDiff !== 0) return prioDiff;
    return a.title.localeCompare(b.title);
  });

  const buckets: TimelineHourBucket[] = [];
  for (let h = 7; h <= 23; h++) {
    const bucketStart = h === 7 ? 0 : h * 60;
    const bucketEnd = h === 23 ? 24 * 60 : (h + 1) * 60;

    const bucketEntries = entries.filter(
      (entry) => entry.startMinutes >= bucketStart && entry.startMinutes < bucketEnd,
    );

    buckets.push({
      hour: h,
      hourHHMM: `${String(h).padStart(2, '0')}:00`,
      entries: bucketEntries,
    });
  }

  return buckets;
}
