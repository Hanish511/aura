import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bell,
  BookOpen,
  CalendarClock,
  Check,
  CheckSquare,
  Edit3,
  Languages,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { formatTime12h } from '../parser/voiceParser';
import type { ParseVoiceResponse } from '../types/aura';

interface ReviewPreviewCardProps {
  result: ParseVoiceResponse;
  onResolveAmbiguousTime: (taskId: string, timeHHMM: string) => void;
  onConfirmAndSave: () => Promise<void>;
  onDiscard: () => void;
  onRetryMicOrEdit: () => void;
  saving: boolean;
}

export function ReviewPreviewCard({
  result,
  onResolveAmbiguousTime,
  onConfirmAndSave,
  onDiscard,
  onRetryMicOrEdit,
  saving,
}: ReviewPreviewCardProps) {
  if (result.status === 'low_confidence') {
    return (
      <motion.section
        key="low-confidence-alert"
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        role="alert"
        aria-labelledby="low-confidence-title"
        className="overflow-hidden rounded-2xl border border-[#D97706]/45 bg-[#FFFBEB] shadow-[0_2px_8px_rgba(217,119,6,0.08)]"
      >
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D97706]/30 bg-[#FFFFFF] text-[#D97706]">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="low-confidence-title" className="text-base font-bold text-[#141413]">
                {result.warningTitle ?? 'Background noise detected — audio confidence low'}
              </h2>
              <p className="mt-1 text-sm text-[#5C5A54]">{result.warningDetail}</p>
              <p className="mt-2.5 rounded-lg border border-[#D97706]/25 bg-[#FFFFFF] px-3 py-2 font-mono text-xs text-[#5C5A54]">
                Captured: &ldquo;{result.rawTranscript}&rdquo;
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRetryMicOrEdit}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#D97706] px-3.5 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#B45309] active:scale-[0.98] transition-all duration-150 whitespace-nowrap shrink-0"
            >
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit Transcript</span>
            </button>
            <button
              type="button"
              onClick={onDiscard}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E0D8] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#5C5A54] hover:border-[#141413]/30 hover:text-[#141413] active:scale-[0.98] transition-all duration-150 whitespace-nowrap shrink-0"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Dismiss</span>
            </button>
          </div>
        </div>
      </motion.section>
    );
  }

  const unresolvedAmbiguousCount = result.tasks.filter(
    (t) => t.timeStatus === 'ambiguous',
  ).length;

  return (
    <motion.section
      key={`review-ok-${result.rawTranscript.slice(0, 24)}`}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      aria-labelledby="review-preview-heading"
      className="overflow-hidden rounded-2xl border border-[#2563EB]/30 bg-[#FFFFFF] shadow-[0_4px_16px_rgba(37,99,235,0.06)]"
    >
      <div className="flex flex-col gap-3 border-b border-[#E4E0D8] bg-[#FAF9F6] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h2 id="review-preview-heading" className="text-base font-bold text-[#141413]">
            Review Before Saving
          </h2>
          <p className="mt-0.5 text-xs text-[#5C5A54]">
            Verify parsed tasks, routine shifts, and time blocks before adding to your schedule.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onDiscard}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E0D8] bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-[#5C5A54] hover:border-[#141413]/30 hover:text-[#141413] active:scale-[0.98] transition-all duration-150 whitespace-nowrap shrink-0"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Discard</span>
          </button>
          <button
            type="button"
            disabled={saving || unresolvedAmbiguousCount > 0}
            onClick={() => void onConfirmAndSave()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-[#FFFFFF] shadow-[0_2px_8px_rgba(37,99,235,0.22)] hover:-translate-y-0.5 hover:bg-[#1D4ED8] active:scale-[0.98] disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-45 transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{saving ? 'Saving…' : 'Confirm & Add to Schedule'}</span>
          </button>
        </div>
      </div>

      {/* Dynamic Routine Override Banner (Warm Amber) */}
      {result.routineOverride && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D97706]/25 bg-[#FFFBEB] px-5 py-3 text-[#92400E] sm:px-6">
          <div className="flex flex-wrap items-center gap-2.5 text-sm">
            <CalendarClock className="h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
            <span className="font-semibold text-[#141413]">Routine Shift Detected:</span>
            <span className="font-medium text-[#141413]">{result.routineOverride.label}</span>
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold tabular-nums">
              <span className="text-[#78756E] line-through">
                {formatTime12h(result.routineOverride.previousTime)}
              </span>
              <ArrowRight className="h-3 w-3 text-[#D97706]" aria-hidden="true" />
              <span className="text-[#B45309]">{formatTime12h(result.routineOverride.newTime)}</span>
            </span>
          </div>
          <span className="text-xs font-medium text-[#92400E]">{result.routineOverride.reason}</span>
        </div>
      )}

      {/* Parsed Tasks List */}
      <div className="divide-y divide-[#E4E0D8] px-5 sm:px-6">
        {result.tasks.map((task) => {
          const isAmbiguous = task.timeStatus === 'ambiguous';
          const linkedBlock = result.proposedBlocks.find((b) => b.linkedTaskId === task.id);
          const isPointAction = task.kind === 'task' && task.durationMinutes === null;
          const modeLabel =
            task.kind === 'reminder'
              ? 'Reminder'
              : isPointAction
                ? 'Action'
                : task.kind === 'study'
                  ? 'Study Block'
                  : 'Task';
          const showBlockRange = Boolean(
            linkedBlock && !linkedBlock.isPointInTime && linkedBlock.endTime !== linkedBlock.startTime,
          );

          return (
            <div key={task.id} className="py-4 transition-colors duration-150">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    {task.kind === 'reminder' ? (
                      <Bell className="h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
                    ) : isPointAction ? (
                      <CheckSquare className="h-4 w-4 shrink-0 text-[#5C5A54]" aria-hidden="true" />
                    ) : (
                      <BookOpen className="h-4 w-4 shrink-0 text-[#2563EB]" aria-hidden="true" />
                    )}
                    <h3 className="text-sm font-semibold text-[#141413]">{task.title}</h3>
                  </div>

                  {/* Clean Metadata Line */}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C5A54]">
                    <span className="font-semibold text-[#141413]">{modeLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{task.dayScope}</span>
                    {task.scheduledTime && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-semibold tabular-nums text-[#2563EB]">
                          {showBlockRange && linkedBlock
                            ? `${formatTime12h(linkedBlock.startTime)} – ${formatTime12h(linkedBlock.endTime)}`
                            : formatTime12h(task.scheduledTime)}
                        </span>
                      </>
                    )}
                    {task.durationMinutes && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {task.durationMinutes >= 60
                            ? `${(task.durationMinutes / 60).toFixed(task.durationMinutes % 60 === 0 ? 0 : 1)}h`
                            : `${task.durationMinutes}m`}
                        </span>
                      </>
                    )}
                    {task.detectedLanguageMix !== 'English' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#2563EB]/25 bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-medium text-[#1D4ED8]">
                          <Languages className="h-3 w-3" aria-hidden="true" />
                          <span>{task.detectedLanguageMix} normalized</span>
                        </span>
                      </>
                    )}
                  </div>

                  {/* Relative Calculation Note */}
                  {task.calculationNote && (
                    <p className="text-xs font-medium text-[#2563EB]">
                      Schedule math: {task.calculationNote}
                    </p>
                  )}

                  {/* Preserved Spoken Snippet for Code-Switching */}
                  {task.detectedLanguageMix !== 'English' && (
                    <div className="mt-2 rounded-lg border border-[#E4E0D8] bg-[#FAF9F6] px-3 py-2 text-xs text-[#5C5A54]">
                      <span className="font-semibold text-[#141413]">Spoken: </span>
                      <span>&ldquo;{task.originalSnippet}&rdquo;</span>
                      {task.normalizedTerms.length > 0 && (
                        <span className="ml-2 font-mono text-[11px] text-[#78756E]">
                          (
                          {task.normalizedTerms
                            .map((t) => `${t.original} → ${t.normalized}`)
                            .join(' · ')}
                          )
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Ambiguous Time Quick-Pick Amber Prompt */}
                {isAmbiguous && (
                  <div className="rounded-xl border border-[#D97706]/35 bg-[#FFFBEB] p-3 sm:max-w-xs sm:shrink-0">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#92400E]">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#D97706]" aria-hidden="true" />
                      <span>Vague time: &ldquo;{task.vagueLabel}&rdquo; — pick a slot</span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {task.quickPickTimes.map((timeVal) => (
                        <button
                          key={timeVal}
                          type="button"
                          onClick={() => onResolveAmbiguousTime(task.id, timeVal)}
                          className="rounded-lg border border-[#D97706]/35 bg-[#FFFFFF] px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-[#141413] hover:-translate-y-0.5 hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] active:scale-95 transition-all duration-150 whitespace-nowrap shrink-0"
                        >
                          {formatTime12h(timeVal)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {!isAmbiguous && task.vagueLabel && task.scheduledTime && (
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-[#2563EB]/25 bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#1D4ED8] shrink-0">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Set to <span className="font-mono tabular-nums">{formatTime12h(task.scheduledTime)}</span>
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {unresolvedAmbiguousCount > 0 && (
        <div className="border-t border-[#D97706]/25 bg-[#FFFBEB] px-5 py-2.5 text-xs font-medium text-[#92400E] sm:px-6">
          Pick a quick-pick time above for{' '}
          {unresolvedAmbiguousCount === 1
            ? 'the ambiguous item'
            : `${unresolvedAmbiguousCount} ambiguous items`}{' '}
          before confirming.
        </div>
      )}
    </motion.section>
  );
}
