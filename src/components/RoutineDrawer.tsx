import { useEffect, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { RoutineAnchors } from '../types/aura';

interface RoutineDrawerProps {
  open: boolean;
  anchors: RoutineAnchors;
  onClose: () => void;
  onSave: (updated: RoutineAnchors) => Promise<void>;
  onResetDemo: () => Promise<void>;
}

const BUFFER_PRESETS = [15, 30, 45, 60];

export function RoutineDrawer({
  open,
  anchors,
  onClose,
  onSave,
  onResetDemo,
}: RoutineDrawerProps) {
  const [draft, setDraft] = useState<RoutineAnchors>(anchors);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(anchors);
  }, [anchors, open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(draft);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="routine-drawer-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="fixed inset-0 z-50 flex justify-end bg-[#141413]/30 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            key="routine-drawer-panel"
            initial={{ x: 28, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 28, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="routine-drawer-title"
            className="flex h-full w-full max-w-md flex-col border-l border-[#E4E0D8] bg-[#FFFFFF] text-[#141413] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E4E0D8] bg-[#FAF9F6] px-6 py-4">
              <div>
                <h2 id="routine-drawer-title" className="text-base font-bold text-[#141413]">
                  Edit Routine
                </h2>
                <p className="mt-0.5 text-xs text-[#5C5A54]">
                  Aura uses these anchors to compute relative study blocks automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close routine drawer"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E4E0D8] bg-[#FFFFFF] text-[#5C5A54] hover:border-[#141413]/30 hover:text-[#141413] transition-colors"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex flex-1 flex-col justify-between overflow-y-auto p-6"
            >
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="anchor-wake" className="block text-xs font-semibold text-[#141413]">
                      Wake up
                    </label>
                    <input
                      id="anchor-wake"
                      type="time"
                      value={draft.wake}
                      onChange={(e) => setDraft({ ...draft, wake: e.target.value })}
                      className="mt-1.5 w-full rounded-xl border border-[#E4E0D8] bg-[#FAF9F6] px-3 py-2 font-mono text-sm tabular-nums text-[#141413] focus:border-[#2563EB] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="anchor-college" className="block text-xs font-semibold text-[#141413]">
                      College starts
                    </label>
                    <input
                      id="anchor-college"
                      type="time"
                      value={draft.college}
                      onChange={(e) => setDraft({ ...draft, college: e.target.value })}
                      className="mt-1.5 w-full rounded-xl border border-[#E4E0D8] bg-[#FAF9F6] px-3 py-2 font-mono text-sm tabular-nums text-[#141413] focus:border-[#2563EB] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="anchor-reach-home"
                      className="block text-xs font-semibold text-[#141413]"
                    >
                      Reach home
                    </label>
                    <input
                      id="anchor-reach-home"
                      type="time"
                      value={draft.reachHome}
                      onChange={(e) => setDraft({ ...draft, reachHome: e.target.value })}
                      className="mt-1.5 w-full rounded-xl border border-[#E4E0D8] bg-[#FAF9F6] px-3 py-2 font-mono text-sm tabular-nums text-[#141413] focus:border-[#2563EB] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="anchor-sleep" className="block text-xs font-semibold text-[#141413]">
                      Sleep target
                    </label>
                    <input
                      id="anchor-sleep"
                      type="time"
                      value={draft.sleep}
                      onChange={(e) => setDraft({ ...draft, sleep: e.target.value })}
                      className="mt-1.5 w-full rounded-xl border border-[#E4E0D8] bg-[#FAF9F6] px-3 py-2 font-mono text-sm tabular-nums text-[#141413] focus:border-[#2563EB] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="anchor-buffer" className="block text-xs font-semibold text-[#141413]">
                    Freshen-up buffer (minutes)
                  </label>
                  <div className="mt-2 flex items-center gap-2">
                    {BUFFER_PRESETS.map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setDraft({ ...draft, freshenUpMinutes: mins })}
                        className={`rounded-xl border px-3 py-1.5 font-mono text-xs font-semibold tabular-nums transition-all duration-150 ${
                          draft.freshenUpMinutes === mins
                            ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                            : 'border-[#E4E0D8] bg-[#FAF9F6] text-[#5C5A54] hover:border-[#2563EB]/45 hover:text-[#141413]'
                        }`}
                      >
                        {mins}m
                      </button>
                    ))}
                    <input
                      id="anchor-buffer"
                      type="number"
                      min={0}
                      max={180}
                      step={5}
                      value={draft.freshenUpMinutes}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          freshenUpMinutes: Math.max(0, Math.min(180, Number(e.target.value) || 0)),
                        })
                      }
                      className="ml-auto w-20 rounded-xl border border-[#E4E0D8] bg-[#FAF9F6] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#141413] focus:border-[#2563EB] focus:bg-[#FFFFFF] focus:outline-none"
                    />
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#5C5A54]">
                    When you say &ldquo;after going home&rdquo;, study blocks automatically start after your active reach-home time plus this buffer.
                  </p>
                </div>
              </div>

              <div className="mt-8 space-y-3 border-t border-[#E4E0D8] pt-4">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 rounded-xl border border-[#E4E0D8] bg-[#FFFFFF] px-4 py-2.5 text-sm font-medium text-[#5C5A54] hover:border-[#141413]/30 hover:text-[#141413] transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-[#FFFFFF] hover:bg-[#1D4ED8] disabled:opacity-50 transition-colors"
                  >
                    {saving ? 'Saving...' : 'Save Routine'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    setSaving(true);
                    try {
                      await onResetDemo();
                      onClose();
                    } finally {
                      setSaving(false);
                    }
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E4E0D8] bg-[#FAF9F6] px-4 py-2 text-xs font-medium text-[#5C5A54] hover:border-[#141413]/30 hover:text-[#141413] transition-colors"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset Routine &amp; Sample Schedule</span>
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
