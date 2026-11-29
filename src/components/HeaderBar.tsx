import { SlidersHorizontal } from 'lucide-react';
import type { RoutineAnchors } from '../types/aura';
import { formatCompactTime12h } from '../parser/voiceParser';

interface HeaderBarProps {
  anchors: RoutineAnchors;
  reachHomeOverriddenFrom: string | null;
  onOpenRoutineDrawer: () => void;
  isListening?: boolean;
}

export function HeaderBar({
  anchors,
  reachHomeOverriddenFrom,
  onOpenRoutineDrawer,
  isListening = false,
}: HeaderBarProps) {
  const anchorItems = [
    { key: 'wake', label: 'Wake', value: formatCompactTime12h(anchors.wake), shifted: false },
    { key: 'college', label: 'College', value: formatCompactTime12h(anchors.college), shifted: false },
    {
      key: 'reachHome',
      label: 'Home',
      value: formatCompactTime12h(anchors.reachHome),
      shifted: Boolean(reachHomeOverriddenFrom && reachHomeOverriddenFrom !== anchors.reachHome),
    },
    {
      key: 'freshenUp',
      label: 'Buffer',
      value: `${anchors.freshenUpMinutes}m`,
      shifted: false,
    },
    { key: 'sleep', label: 'Sleep', value: formatCompactTime12h(anchors.sleep), shifted: false },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-[#E4E0D8] bg-[#F6F4EF]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6 lg:gap-8">
        <span
          aria-label="aura"
          className="font-wordmark text-[1.875rem] font-bold leading-none tracking-[-0.05em] text-[#141413] select-none whitespace-nowrap shrink-0"
        >
          {'aur'}<span data-testid="aura-wordmark-tail" className={`transition-colors duration-150 ${isListening ? 'text-[#2563EB]' : 'text-[#141413]'}`}>a</span>
        </span>

        <div
          className="hidden lg:flex items-center gap-1.5 overflow-x-auto"
          aria-label="Current routine anchors"
        >
          {anchorItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={onOpenRoutineDrawer}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] whitespace-nowrap shrink-0 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
                item.shifted
                  ? 'border-[#D97706]/50 bg-[#FFFBEB] text-[#92400E] font-medium shadow-[0_1px_2px_rgba(217,119,6,0.08)]'
                  : 'border-[#E4E0D8] bg-[#FFFFFF] text-[#5C5A54] hover:border-[#2563EB]/45 hover:text-[#141413]'
              }`}
            >
              <span className={item.shifted ? 'text-[#B45309]' : 'text-[#78756E]'}>
                {item.label}
              </span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  item.shifted ? 'text-[#92400E]' : 'text-[#141413]'
                }`}
              >
                {item.value}
              </span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onOpenRoutineDrawer}
          className="inline-flex items-center gap-2 rounded-lg border border-[#E4E0D8] bg-[#FFFFFF] px-3.5 py-1.5 text-xs font-semibold text-[#141413] shadow-[0_1px_2px_rgba(20,20,19,0.04)] hover:-translate-y-0.5 hover:border-[#2563EB]/50 hover:text-[#2563EB] active:scale-[0.98] transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
          <span className="lg:hidden font-mono tabular-nums text-[#5C5A54]">
            Home {formatCompactTime12h(anchors.reachHome)} ·
          </span>
          <span>Edit Routine</span>
        </button>
      </div>
    </header>
  );
}
