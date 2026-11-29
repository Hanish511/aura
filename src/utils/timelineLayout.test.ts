import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ANCHORS } from '../parser/voiceParser.ts';
import type { ScheduleBlock } from '../types/aura.ts';
import { buildTimelineHours } from './timelineLayout.ts';

test('buildTimelineHours sorts anchors, freshen-up buffer, and concurrent blocks without dropping items', () => {
  const blocks: ScheduleBlock[] = [
    {
      id: 'b1',
      title: 'Bring lab record (for tomorrow)',
      type: 'reminder',
      startTime: '21:00',
      endTime: '21:15',
      dayScope: 'tonight',
    },
    {
      id: 'b2',
      title: 'Practice coding',
      type: 'study',
      startTime: '21:00',
      endTime: '22:00',
      dayScope: 'tonight',
    },
    {
      id: 'b3',
      title: 'Study & complete DBMS assignment',
      type: 'study',
      startTime: '15:00',
      endTime: '17:00',
      dayScope: 'today',
    },
    {
      id: 'b4',
      title: 'Submit OS assignment',
      type: 'study',
      startTime: '09:00',
      endTime: '10:00',
      dayScope: 'tomorrow',
    },
  ];

  const shiftedAnchors = { ...DEFAULT_ANCHORS, reachHome: '14:30' };
  const buckets = buildTimelineHours(shiftedAnchors, blocks, '16:30');

  assert.equal(buckets.length, 17); // 7 AM through 11 PM

  const hour14 = buckets.find((b) => b.hour === 14);
  assert.ok(hour14);
  assert.equal(hour14.entries.length, 2);
  assert.equal(hour14.entries[0].kind, 'anchor');
  assert.equal(hour14.entries[0].isShiftedAnchor, true);
  assert.equal(hour14.entries[0].shiftedFrom, '16:30');
  assert.equal(hour14.entries[1].kind, 'buffer');
  assert.equal(hour14.entries[1].endTime, '15:00');

  const hour15 = buckets.find((b) => b.hour === 15);
  assert.ok(hour15);
  assert.equal(hour15.entries.length, 1);
  assert.equal(hour15.entries[0].title, 'Study & complete DBMS assignment');
  assert.equal(hour15.entries[0].durationMinutes, 120);

  // Concurrent 9 PM blocks stack in clean deterministic priority (study before reminder)
  const hour21 = buckets.find((b) => b.hour === 21);
  assert.ok(hour21);
  assert.equal(hour21.entries.length, 2);
  assert.equal(hour21.entries[0].kind, 'study');
  assert.equal(hour21.entries[1].kind, 'reminder');

  // Tomorrow blocks are excluded from today's timeline
  const allTitles = buckets.flatMap((b) => b.entries.map((e) => e.title));
  assert.ok(!allTitles.includes('Submit OS assignment'));
});

test('buildTimelineHours preserves point-in-time markers with zero duration', () => {
  const blocks: ScheduleBlock[] = [
    {
      id: 'point-action',
      title: 'Hand in lab report',
      type: 'task',
      startTime: '14:00',
      endTime: '14:00',
      dayScope: 'today',
      isPointInTime: true,
    },
  ];
  const buckets = buildTimelineHours(DEFAULT_ANCHORS, blocks, null);
  const hour14 = buckets.find((b) => b.hour === 14);
  assert.ok(hour14);
  assert.equal(hour14.entries.length, 1);
  assert.equal(hour14.entries[0].isPointInTime, true);
  assert.equal(hour14.entries[0].durationMinutes, 0);
  assert.equal(hour14.entries[0].endTime, null);
});

