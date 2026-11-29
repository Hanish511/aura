import { Bell, BookOpen, Check, CheckSquare, Trash2, Volume2, VolumeX } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { formatTime12h } from '../parser/voiceParser';
import type { TaskFilter, TodoItem } from '../types/aura';
import {
  computeTodoTimingMap,
  REMINDER_HELPER_NOTE,
  type TimingBadgeStatus,
} from '../utils/reminderStatus';

interface TodoListPanelProps {
  todos: TodoItem[];
  filter: TaskFilter;
  onFilterChange: (filter: TaskFilter) => void;
  onToggleTodo: (id: string, completed: boolean) => Promise<void>;
  onDeleteTodo: (id: string) => Promise<void>;
  nowMinutes: number;
  chimeEnabled: boolean;
  onToggleChime: () => void;
}

function getTimingBadgeClasses(status: TimingBadgeStatus): string {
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

export function TodoListPanel({
  todos,
  filter,
  onFilterChange,
  onToggleTodo,
  onDeleteTodo,
  nowMinutes,
  chimeEnabled,
  onToggleChime,
}: TodoListPanelProps) {
  const pendingCount = todos.filter((t) => !t.completed).length;
  const completedCount = todos.filter((t) => t.completed).length;
  const timingMap = computeTodoTimingMap(todos, nowMinutes);

  const filteredTodos = todos.filter((todo) => {
    if (filter === 'pending') return !todo.completed;
    if (filter === 'completed') return todo.completed;
    return true;
  });

  const tabs: { key: TaskFilter; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: todos.length },
    { key: 'pending', label: 'Active', count: pendingCount },
    { key: 'completed', label: 'Done', count: completedCount },
  ];

  return (
    <section
      aria-labelledby="todo-list-heading"
      className="flex flex-col rounded-2xl border border-[#E4E0D8] bg-[#FFFFFF] shadow-[0_1px_3px_rgba(20,20,19,0.04)]"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#E4E0D8] px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h2 id="todo-list-heading" className="text-base font-bold tracking-tight text-[#141413]">
              Tasks
            </h2>
            <p className="mt-0.5 font-mono text-xs tabular-nums text-[#5C5A54]">
              {pendingCount} active · {completedCount} done
            </p>
          </div>

          <button
            type="button"
            data-testid="chime-toggle-btn"
            aria-pressed={chimeEnabled}
            onClick={onToggleChime}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all duration-150 whitespace-nowrap shrink-0 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
              chimeEnabled
                ? 'border-[#2563EB]/40 bg-[#EFF6FF] text-[#1D4ED8] shadow-[0_1px_2px_rgba(37,99,235,0.1)]'
                : 'border-[#E4E0D8] bg-[#FAF9F6] text-[#5C5A54] hover:border-[#2563EB]/35 hover:text-[#141413]'
            }`}
          >
            {chimeEnabled ? (
              <Volume2 className="h-3 w-3 text-[#2563EB]" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3 w-3 text-[#78756E]" aria-hidden="true" />
            )}
            <span>Soft Chime: {chimeEnabled ? 'On' : 'Off'}</span>
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Filter tasks"
          className="inline-flex w-fit items-center gap-0.5 rounded-xl border border-[#E4E0D8] bg-[#F6F4EF] p-1"
        >
          {tabs.map((tab) => {
            const active = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onFilterChange(tab.key)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all duration-150 whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'bg-[#FFFFFF] text-[#141413] shadow-[0_1px_2px_rgba(20,20,19,0.08)]'
                    : 'text-[#5C5A54] hover:text-[#141413]'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>
      </div>

      {filteredTodos.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-5 py-12 text-center">
          <CheckSquare className="h-8 w-8 text-[#C9C4BA]" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-[#141413]">
            {filter === 'completed'
              ? 'No completed tasks yet'
              : filter === 'pending'
                ? 'All tasks completed'
                : 'No tasks scheduled yet'}
          </p>
          <p className="mt-1 text-xs text-[#5C5A54]">
            Record a voice dump or try one of the quick voice presets above.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[#E4E0D8]" data-testid="todo-list">
          <AnimatePresence initial={false}>
            {filteredTodos.map((todo) => {
              const isReminder = todo.kind === 'reminder';
              const isStudy = todo.kind === 'study';
              const isAction = todo.kind === 'task' && !todo.durationMinutes;
              const badgeLabel = isReminder
                ? 'Reminder'
                : isStudy
                  ? 'Study'
                  : isAction
                    ? 'Action'
                    : 'Task';

              const timing = timingMap.get(todo.id);
              const timingStatus = timing?.status ?? 'none';

              const rowHighlightClass = todo.completed
                ? 'bg-[#FAF9F6]'
                : timingStatus === 'overdue'
                  ? 'bg-[#FEF2F2]/60 border-l-2 border-l-[#DC2626]'
                  : timingStatus === 'due'
                    ? 'bg-[#FFFBEB]/75 border-l-2 border-l-[#D97706]'
                    : timingStatus === 'now' || timingStatus === 'up_next'
                      ? 'bg-[#EFF6FF]/45 border-l-2 border-l-[#2563EB]'
                      : 'hover:bg-[#FAF9F6]';

              return (
                <motion.li
                  key={todo.id}
                  layout="position"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  data-testid={`todo-item-${todo.id}`}
                  data-timing-status={timingStatus}
                  className={`group flex items-start justify-between gap-3 px-5 py-3.5 transition-colors duration-150 ${rowHighlightClass}`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="relative mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
                      <input
                        id={`todo-check-${todo.id}`}
                        type="checkbox"
                        checked={todo.completed}
                        onChange={(e) => void onToggleTodo(todo.id, e.target.checked)}
                        aria-label={`Mark '${todo.title}' as ${todo.completed ? 'pending' : 'completed'}`}
                        className="peer h-5 w-5 appearance-none rounded-md border border-[#D4CFC5] bg-[#FFFFFF] transition-all duration-150 checked:border-[#2563EB] checked:bg-[#2563EB] hover:border-[#2563EB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] cursor-pointer"
                      />
                      <Check
                        aria-hidden="true"
                        className={`pointer-events-none absolute h-3.5 w-3.5 text-[#FFFFFF] transition-transform duration-150 ${
                          todo.completed ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
                        }`}
                      />
                    </div>

                    <div className="min-w-0">
                      <label
                        htmlFor={`todo-check-${todo.id}`}
                        className={`block cursor-pointer text-sm font-semibold leading-snug transition-colors duration-150 ${
                          todo.completed ? 'text-[#8A867E] line-through' : 'text-[#141413]'
                        }`}
                      >
                        {todo.title}
                      </label>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#5C5A54]">
                        {timing?.label && (
                          <span
                            data-testid={`todo-timing-badge-${todo.id}`}
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${getTimingBadgeClasses(timingStatus)}`}
                          >
                            {timing.label}
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                            isReminder
                              ? 'border-[#D97706]/30 bg-[#FFFBEB] text-[#B45309]'
                              : isStudy
                                ? 'border-[#2563EB]/25 bg-[#EFF6FF] text-[#1D4ED8]'
                                : 'border-[#E4E0D8] bg-[#FAF9F6] text-[#5C5A54]'
                          }`}
                        >
                          {isReminder ? (
                            <Bell className="h-2.5 w-2.5" aria-hidden="true" />
                          ) : isStudy ? (
                            <BookOpen className="h-2.5 w-2.5" aria-hidden="true" />
                          ) : (
                            <CheckSquare className="h-2.5 w-2.5" aria-hidden="true" />
                          )}
                          <span>{badgeLabel}</span>
                        </span>
                        <span className="capitalize">{todo.dayScope}</span>
                        {todo.scheduledTime && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-mono font-medium tabular-nums ${
                                timingStatus === 'overdue' ? 'text-[#B91C1C]' : 'text-[#141413]'
                              }`}
                            >
                              {formatTime12h(todo.scheduledTime)}
                            </span>
                          </>
                        )}
                        {todo.durationMinutes && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {todo.durationMinutes >= 60
                                ? `${(todo.durationMinutes / 60).toFixed(todo.durationMinutes % 60 === 0 ? 0 : 1)}h`
                                : `${todo.durationMinutes}m`}
                            </span>
                          </>
                        )}
                        {todo.detectedLanguageMix !== 'English' && (
                          <span className="rounded-full border border-[#2563EB]/20 bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-medium text-[#1D4ED8]">
                            {todo.detectedLanguageMix}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void onDeleteTodo(todo.id)}
                    aria-label={`Delete '${todo.title}'`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#8A867E] hover:bg-[#FFFBEB] hover:text-[#B45309] active:scale-95 transition-all duration-150"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}

      <div
        data-testid="reminder-scope-note"
        className="rounded-b-2xl border-t border-[#E4E0D8] bg-[#FAF9F6] px-5 py-2.5 text-[11px] leading-relaxed"
      >
        <p className="font-medium text-[#78756E]">{REMINDER_HELPER_NOTE}</p>
      </div>
    </section>
  );
}
