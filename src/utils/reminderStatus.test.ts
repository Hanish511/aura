import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBlockTimingMap,
  computeTodoTimingMap,
  findDueRemindersToFire,
  findNextPulseBlock,
  REMINDER_HELPER_NOTE,
} from './reminderStatus.ts';
import type { ScheduleBlock, TodoItem } from '../types/aura.ts';

function makeTodo(overrides: Partial<TodoItem>): TodoItem {
  return {
    id: 'todo-1',
    title: 'Sample task',
    kind: 'task',
    dayScope: 'today',
    scheduledTime: '14:00',
    durationMinutes: null,
    completed: false,
    originalSnippet: 'Sample task',
    detectedLanguageMix: 'English',
    createdAt: '2026-11-28T00:00:00.000Z',
    ...overrides,
  };
}

function makeBlock(overrides: Partial<ScheduleBlock>): ScheduleBlock {
  return {
    id: 'block-1',
    linkedTodoId: 'todo-1',
    title: 'Sample block',
    type: 'study',
    startTime: '14:00',
    endTime: '15:00',
    dayScope: 'today',
    ...overrides,
  };
}

test('computeTodoTimingMap marks due, now, overdue, and earliest up_next accurately', () => {
  const todos: TodoItem[] = [
    makeTodo({ id: 'past-action', scheduledTime: '09:00', kind: 'reminder' }),
    makeTodo({ id: 'due-action', scheduledTime: '14:00', kind: 'reminder' }),
    makeTodo({ id: 'active-study', scheduledTime: '13:30', durationMinutes: 60, kind: 'study' }),
    makeTodo({ id: 'next-task', scheduledTime: '14:20', durationMinutes: 30, kind: 'study' }),
    makeTodo({ id: 'later-task', scheduledTime: '17:00', durationMinutes: 45, kind: 'study' }),
    makeTodo({ id: 'done-early', scheduledTime: '08:00', completed: true }),
    makeTodo({ id: 'tomorrow-task', scheduledTime: '14:05', dayScope: 'tomorrow' }),
  ];

  // 14:02 = 842 minutes
  const map = computeTodoTimingMap(todos, 14 * 60 + 2);

  assert.equal(map.get('past-action')?.status, 'overdue');
  assert.equal(map.get('past-action')?.label, 'Overdue');

  assert.equal(map.get('due-action')?.status, 'due');
  assert.equal(map.get('due-action')?.label, 'Due');

  assert.equal(map.get('active-study')?.status, 'now');
  assert.equal(map.get('active-study')?.label, 'Now');

  assert.equal(map.get('next-task')?.status, 'up_next');
  assert.equal(map.get('next-task')?.label, 'Up Next · 18m');

  assert.equal(map.get('later-task')?.status, 'none');
  assert.equal(map.get('done-early')?.status, 'none');
  assert.equal(map.get('tomorrow-task')?.status, 'none');
});

test('computeBlockTimingMap suppresses overdue and up_next for completed linked todos', () => {
  const todos: TodoItem[] = [
    makeTodo({ id: 't-done', scheduledTime: '09:00', durationMinutes: 60, completed: true }),
    makeTodo({ id: 't-open', scheduledTime: '17:30', durationMinutes: 45, completed: false }),
  ];
  const blocks: ScheduleBlock[] = [
    makeBlock({ id: 'b-done', linkedTodoId: 't-done', startTime: '09:00', endTime: '10:00' }),
    makeBlock({ id: 'b-open', linkedTodoId: 't-open', startTime: '17:30', endTime: '18:15' }),
  ];

  const map = computeBlockTimingMap(blocks, todos, 15 * 60);
  assert.equal(map.get('b-done')?.status, 'none');
  assert.equal(map.get('b-open')?.status, 'up_next');
  assert.equal(map.get('b-open')?.label, 'Up Next');
});

test('findNextPulseBlock prioritizes active/due block over future or overdue blocks', () => {
  const todos: TodoItem[] = [
    makeTodo({ id: 't-1', scheduledTime: '10:00', durationMinutes: 60, completed: false }),
    makeTodo({ id: 't-2', scheduledTime: '15:00', durationMinutes: 60, completed: false }),
  ];
  const blocks: ScheduleBlock[] = [
    makeBlock({ id: 'b-1', linkedTodoId: 't-1', startTime: '10:00', endTime: '11:00' }),
    makeBlock({ id: 'b-2', linkedTodoId: 't-2', startTime: '15:00', endTime: '16:00' }),
  ];

  const pulse = findNextPulseBlock(blocks, todos, 14 * 60);
  assert.equal(pulse?.block.id, 'b-2');
  assert.equal(pulse?.timing.status, 'up_next');
});

test('findDueRemindersToFire triggers once on arrival and skips already-fired or completed items', () => {
  const todos: TodoItem[] = [
    makeTodo({ id: 't-due', title: 'Submit OS lab', scheduledTime: '14:30', kind: 'reminder' }),
    makeTodo({ id: 't-old', title: 'Morning task', scheduledTime: '09:00', kind: 'task' }),
    makeTodo({ id: 't-done', title: 'Completed task', scheduledTime: '14:30', completed: true }),
  ];
  const blocks: ScheduleBlock[] = [
    makeBlock({
      id: 'b-due',
      linkedTodoId: 't-due',
      title: 'Submit OS lab',
      startTime: '14:30',
      endTime: '14:30',
      isPointInTime: true,
    }),
  ];

  const firedKeys = new Set<string>();
  const firstTick = findDueRemindersToFire(
    todos,
    blocks,
    14 * 60 + 30,
    14 * 60 + 29,
    firedKeys,
    '2026-11-28',
  );

  assert.equal(firstTick.length, 1);
  assert.equal(firstTick[0].title, 'Submit OS lab');

  firedKeys.add(firstTick[0].key);
  const sameMinuteRetry = findDueRemindersToFire(
    todos,
    blocks,
    14 * 60 + 30,
    14 * 60 + 30,
    firedKeys,
    '2026-11-28',
  );
  assert.equal(sameMinuteRetry.length, 0);

  const newlyAddedAtNow = [
    ...todos,
    makeTodo({ id: 't-added-now', title: 'Check attendance code', scheduledTime: '14:30', kind: 'task' }),
  ];
  const sameMinuteAdded = findDueRemindersToFire(
    newlyAddedAtNow,
    blocks,
    14 * 60 + 30,
    14 * 60 + 30,
    firedKeys,
    '2026-11-28',
  );
  assert.equal(sameMinuteAdded.length, 1);
  assert.equal(sameMinuteAdded[0].title, 'Check attendance code');

  const secondTick = findDueRemindersToFire(
    todos,
    blocks,
    14 * 60 + 31,
    14 * 60 + 30,
    firedKeys,
    '2026-11-28',
  );
  assert.equal(secondTick.length, 0);
});

test('REMINDER_HELPER_NOTE conveys local in-tab highlights and optional soft chime cleanly', () => {
  assert.equal(
    REMINDER_HELPER_NOTE,
    'Reminders highlight due items and can play a soft chime while this Aura tab is open — zero API keys or backend services required.',
  );
});
