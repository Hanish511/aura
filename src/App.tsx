import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, BellRing, CheckCircle2 } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { DailyTimelinePanel } from './components/DailyTimelinePanel';
import { DayPulseBentoCard } from './components/DayPulseBentoCard';
import { HeaderBar } from './components/HeaderBar';
import { ReviewPreviewCard } from './components/ReviewPreviewCard';
import { RoutineDrawer } from './components/RoutineDrawer';
import { TodoListPanel } from './components/TodoListPanel';
import { VoiceCaptureCard, type VoiceStreamStatus } from './components/VoiceCaptureCard';
import { DEFAULT_ANCHORS, formatTime12h, minutesToTime, timeToMinutes } from './parser/voiceParser';
import type {
  AppStatePayload,
  ParseVoiceResponse,
  RoutineAnchors,
  TaskFilter,
  VoiceLanguageCode,
} from './types/aura';
import {
  findDueRemindersToFire,
  getCurrentMinutesOfDay,
  getLocalDateKey,
  playSoftReminderChime,
} from './utils/reminderStatus';

const CHIME_STORAGE_KEY = 'aura:chimeEnabled';

export default function App() {
  const [appState, setAppState] = useState<AppStatePayload>({
    anchors: DEFAULT_ANCHORS,
    todos: [],
    blocks: [],
  });
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [transcript, setTranscript] = useState('');
  const [parsing, setParsing] = useState(false);
  const [parseResult, setParseResult] = useState<ParseVoiceResponse | null>(null);
  const [savingCommit, setSavingCommit] = useState(false);
  const [filter, setFilter] = useState<TaskFilter>('all');
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [reachHomeOverriddenFrom, setReachHomeOverriddenFrom] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);

  const [nowMinutes, setNowMinutes] = useState<number>(() => getCurrentMinutesOfDay());
  const [chimeEnabled, setChimeEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(CHIME_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [dueAlertBanner, setDueAlertBanner] = useState<string | null>(null);

  const firedReminderKeysRef = useRef<Set<string>>(new Set());
  const lastCheckedMinutesRef = useRef<number | null>(getCurrentMinutesOfDay());

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) throw new Error('Failed to load schedule');
      const data = (await res.json()) as AppStatePayload;
      setAppState(data);
    } catch {
      setErrorBanner('Could not connect to the local schedule server. Please refresh.');
    } finally {
      setLoadingInitial(false);
    }
  }, []);

  useEffect(() => {
    void fetchState();
  }, [fetchState]);

  useEffect(() => {
    const syncClock = () => {
      setNowMinutes(getCurrentMinutesOfDay());
    };
    const intervalId = window.setInterval(syncClock, 30000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncClock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', syncClock);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', syncClock);
    };
  }, []);

  useEffect(() => {
    const dateKey = getLocalDateKey();
    const candidates = findDueRemindersToFire(
      appState.todos,
      appState.blocks,
      nowMinutes,
      lastCheckedMinutesRef.current,
      firedReminderKeysRef.current,
      dateKey,
    );

    lastCheckedMinutesRef.current = nowMinutes;

    if (candidates.length > 0) {
      for (const candidate of candidates) {
        firedReminderKeysRef.current.add(candidate.key);
      }
      if (chimeEnabled) {
        playSoftReminderChime();
      }
      const first = candidates[0];
      const suffix = candidates.length > 1 ? ` (+${candidates.length - 1} more)` : '';
      setDueAlertBanner(
        `Due now: ${first.title} (${formatTime12h(first.scheduledTime)})${suffix}`,
      );
    }
  }, [chimeEnabled, nowMinutes, appState.todos, appState.blocks]);

  const handleToggleChime = () => {
    const nextEnabled = !chimeEnabled;
    if (nextEnabled) {
      // Seed past items so toggling soft chime on does not chime for earlier overdue items
      const currentMins = getCurrentMinutesOfDay();
      const dateKey = getLocalDateKey();
      for (const todo of appState.todos) {
        if (todo.scheduledTime && timeToMinutes(todo.scheduledTime) < currentMins) {
          firedReminderKeysRef.current.add(`${dateKey}:todo:${todo.id}:${todo.scheduledTime}`);
        }
      }
      for (const block of appState.blocks) {
        if (timeToMinutes(block.startTime) < currentMins) {
          firedReminderKeysRef.current.add(`${dateKey}:block:${block.id}:${block.startTime}`);
        }
      }
      setNowMinutes(currentMins);
    }

    setChimeEnabled(nextEnabled);
    try {
      window.localStorage.setItem(CHIME_STORAGE_KEY, String(nextEnabled));
    } catch {
      // ignore storage failure
    }
  };

  const handleParseTranscript = async (
    textToParse: string,
    speechLang: VoiceLanguageCode = 'en-IN',
  ) => {
    const trimmed = textToParse.trim();
    if (!trimmed) return;
    setParsing(true);
    setErrorBanner(null);
    setFeedbackBanner(null);
    try {
      const res = await fetch('/api/parse-voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript: trimmed,
          anchors: appState.anchors,
          language: speechLang,
        }),
      });
      if (!res.ok) throw new Error('Parser request failed');
      const parsed = (await res.json()) as ParseVoiceResponse;
      setParseResult(parsed);
    } catch {
      setErrorBanner('Unable to parse voice transcript right now.');
    } finally {
      setParsing(false);
    }
  };

  const handleResolveAmbiguousTime = (taskId: string, timeHHMM: string) => {
    setParseResult((prev) => {
      if (!prev) return null;
      const updatedTasks = prev.tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              scheduledTime: timeHHMM,
              timeStatus: 'resolved' as const,
            }
          : t,
      );

      const targetTask = updatedTasks.find((t) => t.id === taskId);
      const isPointInTime = targetTask ? targetTask.durationMinutes === null : true;
      const updatedEnd =
        targetTask && targetTask.durationMinutes !== null
          ? minutesToTime(timeToMinutes(timeHHMM) + targetTask.durationMinutes)
          : timeHHMM;

      const hasBlock = prev.proposedBlocks.some((b) => b.linkedTaskId === taskId);
      const updatedBlocks = hasBlock
        ? prev.proposedBlocks.map((b) =>
            b.linkedTaskId === taskId
              ? {
                  ...b,
                  startTime: timeHHMM,
                  endTime: updatedEnd,
                  isPointInTime,
                  timeStatus: 'resolved' as const,
                }
              : b,
          )
        : targetTask && targetTask.dayScope !== 'tomorrow'
          ? [
              ...prev.proposedBlocks,
              {
                id: `block-${taskId}`,
                linkedTaskId: taskId,
                title: targetTask.title,
                type: targetTask.kind,
                startTime: timeHHMM,
                endTime: updatedEnd,
                dayScope: targetTask.dayScope,
                isPointInTime,
                timeStatus: 'resolved' as const,
                calculationNote: null,
              },
            ]
          : prev.proposedBlocks;

      return {
        ...prev,
        tasks: updatedTasks,
        proposedBlocks: updatedBlocks,
      };
    });
  };

  const handleConfirmAndSave = async () => {
    if (!parseResult || parseResult.status === 'low_confidence') return;
    setSavingCommit(true);
    setErrorBanner(null);
    try {
      const res = await fetch('/api/schedule/commit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          routineOverride: parseResult.routineOverride,
          tasks: parseResult.tasks,
          blocks: parseResult.proposedBlocks,
        }),
      });
      if (!res.ok) throw new Error('Failed to save schedule');
      const nextState = (await res.json()) as AppStatePayload;
      setAppState(nextState);
      if (parseResult.routineOverride) {
        setReachHomeOverriddenFrom(parseResult.routineOverride.previousTime);
      }
      const addedCount = parseResult.tasks.length;
      setParseResult(null);
      setTranscript('');
      setFeedbackBanner(
        `Added ${addedCount} ${addedCount === 1 ? 'item' : 'items'} to your tasks and schedule.`,
      );
    } catch {
      setErrorBanner('Could not save items to your schedule.');
    } finally {
      setSavingCommit(false);
    }
  };

  const handleSaveAnchors = async (updated: RoutineAnchors) => {
    setErrorBanner(null);
    const res = await fetch('/api/anchors', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated),
    });
    if (!res.ok) {
      setErrorBanner('Failed to update routine anchors.');
      return;
    }
    const nextState = (await res.json()) as AppStatePayload;
    setAppState(nextState);
    setReachHomeOverriddenFrom(null);
    setFeedbackBanner('Routine anchors updated.');
  };

  const handleResetDemo = async () => {
    setErrorBanner(null);
    const res = await fetch('/api/reset', { method: 'POST' });
    if (!res.ok) {
      setErrorBanner('Failed to reset schedule.');
      return;
    }
    const nextState = (await res.json()) as AppStatePayload;
    setAppState(nextState);
    setReachHomeOverriddenFrom(null);
    setParseResult(null);
    setTranscript('');
    setFeedbackBanner('Routine and sample schedule reset to defaults.');
  };

  const handleToggleTodo = async (id: string, completed: boolean) => {
    setAppState((prev) => ({
      ...prev,
      todos: prev.todos.map((t) => (t.id === id ? { ...t, completed } : t)),
    }));
    const res = await fetch(`/api/todos/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed }),
    });
    if (res.ok) {
      const nextState = (await res.json()) as AppStatePayload;
      setAppState(nextState);
    }
  };

  const handleDeleteTodo = async (id: string) => {
    const res = await fetch(`/api/todos/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      const nextState = (await res.json()) as AppStatePayload;
      setAppState(nextState);
    }
  };

  const handleDeleteBlock = async (id: string) => {
    const res = await fetch(`/api/blocks/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      const nextState = (await res.json()) as AppStatePayload;
      setAppState(nextState);
    }
  };

  const streamStatus: Exclude<VoiceStreamStatus, 'Listening'> = !parseResult
    ? 'Ready'
    : parseResult.status === 'low_confidence'
      ? 'Low Confidence'
      : parseResult.tasks.some((t) => t.timeStatus === 'ambiguous')
        ? 'Needs Clarification'
        : 'Parsed';

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#F6F4EF] text-[#141413]">
        <HeaderBar
          anchors={appState.anchors}
          reachHomeOverriddenFrom={reachHomeOverriddenFrom}
          onOpenRoutineDrawer={() => setDrawerOpen(true)}
          isListening={isListening}
        />

        <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:py-7">
          <AnimatePresence>
            {errorBanner && (
              <motion.div
                key="error-banner"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                role="alert"
                className="flex items-center gap-2.5 rounded-xl border border-[#D97706]/45 bg-[#FFFBEB] px-4 py-3 text-sm font-semibold text-[#92400E]"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
                <span>{errorBanner}</span>
              </motion.div>
            )}

            {dueAlertBanner && (
              <motion.div
                key="due-alert-banner"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                role="status"
                data-testid="due-alert-banner"
                className="flex items-center justify-between gap-3 rounded-xl border border-[#D97706]/45 bg-[#FFFBEB] px-4 py-3 text-sm font-semibold text-[#92400E]"
              >
                <div className="flex items-center gap-2">
                  <BellRing className="h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
                  <span>{dueAlertBanner}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setDueAlertBanner(null)}
                  className="text-xs font-semibold text-[#B45309] hover:underline"
                >
                  Dismiss
                </button>
              </motion.div>
            )}

            {feedbackBanner && (
              <motion.div
                key="feedback-banner"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                role="status"
                className="flex items-center justify-between gap-3 rounded-xl border border-[#2563EB]/25 bg-[#EFF6FF] px-4 py-3 text-sm font-semibold text-[#1D4ED8]"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2563EB]" aria-hidden="true" />
                  <span>{feedbackBanner}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setFeedbackBanner(null)}
                  className="text-xs font-semibold text-[#2563EB] hover:underline"
                >
                  Dismiss
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Top Row: Voice Capture (8 cols) + Daily Routine (4 cols) */}
          <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <VoiceCaptureCard
                transcript={transcript}
                onTranscriptChange={setTranscript}
                onParseTranscript={handleParseTranscript}
                onClear={() => {
                  setTranscript('');
                  setParseResult(null);
                  setFeedbackBanner(null);
                }}
                parsing={parsing}
                focusTrigger={focusTrigger}
                streamStatus={streamStatus}
                onListeningChange={setIsListening}
              />
            </div>
            <div className="lg:col-span-4">
              <DayPulseBentoCard
                anchors={appState.anchors}
                todos={appState.todos}
                blocks={appState.blocks}
                reachHomeOverriddenFrom={reachHomeOverriddenFrom}
                onOpenRoutineDrawer={() => setDrawerOpen(true)}
                nowMinutes={nowMinutes}
              />
            </div>
          </div>

          <AnimatePresence mode="wait">
            {parseResult && (
              <ReviewPreviewCard
                result={parseResult}
                onResolveAmbiguousTime={handleResolveAmbiguousTime}
                onConfirmAndSave={handleConfirmAndSave}
                onDiscard={() => setParseResult(null)}
                onRetryMicOrEdit={() => setFocusTrigger((n) => n + 1)}
                saving={savingCommit}
              />
            )}
          </AnimatePresence>

          {/* Bottom Row: Tasks (5 cols) + Today's Schedule (7 cols) */}
          {loadingInitial ? (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="h-80 animate-pulse rounded-2xl border border-[#E4E0D8] bg-[#FFFFFF] lg:col-span-5" />
              <div className="h-80 animate-pulse rounded-2xl border border-[#E4E0D8] bg-[#FFFFFF] lg:col-span-7" />
            </div>
          ) : (
            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <TodoListPanel
                  todos={appState.todos}
                  filter={filter}
                  onFilterChange={setFilter}
                  onToggleTodo={handleToggleTodo}
                  onDeleteTodo={handleDeleteTodo}
                  nowMinutes={nowMinutes}
                  chimeEnabled={chimeEnabled}
                  onToggleChime={handleToggleChime}
                />
              </div>
              <div className="lg:col-span-7">
                <DailyTimelinePanel
                  anchors={appState.anchors}
                  blocks={appState.blocks}
                  todos={appState.todos}
                  reachHomeOverriddenFrom={reachHomeOverriddenFrom}
                  onDeleteBlock={handleDeleteBlock}
                  nowMinutes={nowMinutes}
                />
              </div>
            </div>
          )}
        </main>

        <RoutineDrawer
          open={drawerOpen}
          anchors={appState.anchors}
          onClose={() => setDrawerOpen(false)}
          onSave={handleSaveAnchors}
          onResetDemo={handleResetDemo}
        />
      </div>
    </MotionConfig>
  );
}
