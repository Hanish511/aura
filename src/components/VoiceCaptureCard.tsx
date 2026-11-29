import { ArrowRight, Mic, RotateCcw, Square, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { VoiceLanguageCode } from '../types/aura';
import { selectBestSpeechAlternative } from '../utils/speechHelpers';

export interface VoiceLanguageOption {
  code: VoiceLanguageCode;
  label: string;
  title: string;
  experimental?: boolean;
}

export const VOICE_LANGUAGES: VoiceLanguageOption[] = [
  { code: 'en-IN', label: 'English / Hinglish', title: 'Officially supported via local Web Speech' },
  { code: 'hi-IN', label: 'हिंदी', title: 'Experimental — varies by browser and OS', experimental: true },
  { code: 'te-IN', label: 'తెలుగు', title: 'Experimental — varies by browser and OS', experimental: true },
  { code: 'ta-IN', label: 'தமிழ்', title: 'Experimental — varies by browser and OS', experimental: true },
  { code: 'kn-IN', label: 'ಕನ್ನಡ', title: 'Experimental — varies by browser and OS', experimental: true },
  { code: 'ml-IN', label: 'മലയാളം', title: 'Experimental — varies by browser and OS', experimental: true },
];

const EXPERIMENTAL_LANGS = VOICE_LANGUAGES.filter((l) => l.experimental);

export const TELUGU_SWITCH_HINT_TEXT =
  "Didn't catch clear English/Hinglish words — try Experimental regional (browser-dependent) or type/edit below.";

export interface VoiceSampleChip {
  id: string;
  label: string;
  transcript: string;
}

export const VOICE_SAMPLES: VoiceSampleChip[] = [
  {
    id: 'full-dump',
    label: 'Full brain dump + override',
    transcript:
      'Today I will reach home by 2:30. Tomorrow I have to bring a lab record so remind me tonight. After going home I have to study for 2 hours and complete my DBMS assignment.',
  },
  {
    id: 'code-switch',
    label: 'Tenglish / Hinglish mix',
    transcript:
      'రేపు morning 9కి OS assignment submit చెయ్యాలి, and आज रात को 1 hour coding practice करना है.',
  },
  {
    id: 'ambiguous',
    label: 'Ambiguous or vague time',
    transcript: 'Remind me tonight to pack my record book.',
  },
  {
    id: 'noisy',
    label: 'Noisy or low-confidence audio',
    transcript: '[Noisy corridor static]... submit... maybe tomorrow... [unclear]',
  },
];

const WAVEFORM_BARS = [
  { heightClass: 'h-3', delay: '0ms' },
  { heightClass: 'h-5', delay: '90ms' },
  { heightClass: 'h-7', delay: '180ms' },
  { heightClass: 'h-4', delay: '270ms' },
  { heightClass: 'h-6', delay: '140ms' },
  { heightClass: 'h-4', delay: '220ms' },
  { heightClass: 'h-3', delay: '60ms' },
];

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence?: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onnomatch: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export type VoiceStreamStatus =
  | 'Ready'
  | 'Listening'
  | 'Low Confidence'
  | 'Needs Clarification'
  | 'Parsed';

interface VoiceCaptureCardProps {
  transcript: string;
  onTranscriptChange: (value: string) => void;
  onParseTranscript: (textToParse: string, speechLang?: VoiceLanguageCode) => Promise<void>;
  onClear: () => void;
  parsing: boolean;
  focusTrigger: number;
  streamStatus: Exclude<VoiceStreamStatus, 'Listening'>;
  onListeningChange?: (listening: boolean) => void;
}

export function VoiceCaptureCard({
  transcript,
  onTranscriptChange,
  onParseTranscript,
  onClear,
  parsing,
  focusTrigger,
  streamStatus,
  onListeningChange,
}: VoiceCaptureCardProps) {
  const [isListening, setIsListening] = useState(false);
  const [selectedLang, setSelectedLang] = useState<VoiceLanguageCode>('en-IN');
  const [showRegional, setShowRegional] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const [showTeluguSwitchHint, setShowTeluguSwitchHint] = useState(false);
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const latestTranscriptRef = useRef(transcript);
  latestTranscriptRef.current = transcript;
  const selectedLangRef = useRef<VoiceLanguageCode>(selectedLang);
  selectedLangRef.current = selectedLang;
  const restartLangRef = useRef<VoiceLanguageCode | null>(null);
  const usedMicRef = useRef(false);

  useEffect(() => {
    if (focusTrigger > 0) {
      textareaRef.current?.focus();
    }
  }, [focusTrigger]);

  useEffect(() => {
    if (!transcript.trim()) {
      setActiveSampleId(null);
    }
  }, [transcript]);

  useEffect(() => {
    onListeningChange?.(isListening);
  }, [isListening, onListeningChange]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore cleanup error
        }
      }
    };
  }, []);

  const startListening = (langOverride?: VoiceLanguageCode) => {
    setSpeechNotice(null);
    setShowTeluguSwitchHint(false);
    const activeLang = langOverride ?? selectedLangRef.current;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setSpeechNotice(
        'Live microphone capture is unavailable in this browser. Use the quick voice presets below or type your brain dump directly.',
      );
      textareaRef.current?.focus();
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 3;
      recognition.lang = activeLang;

      recognition.onresult = (event) => {
        let finalAddition = '';
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const alternatives: SpeechRecognitionAlternativeLike[] = [];
          const altCount = Math.min(result.length ?? 1, 3);
          for (let a = 0; a < altCount; a++) {
            if (result[a]) {
              alternatives.push(result[a]);
            }
          }
          const text = selectBestSpeechAlternative(alternatives);
          if (!text) continue;
          if (result.isFinal) {
            finalAddition += text + ' ';
          } else {
            interim += (interim ? ' ' : '') + text;
          }
        }
        if (finalAddition.trim()) {
          const prefix = latestTranscriptRef.current.trim();
          const combined = prefix
            ? /[.!?।,;:]$/.test(prefix)
              ? `${prefix} ${finalAddition.trim()}`
              : `${prefix}, ${finalAddition.trim()}`
            : finalAddition.trim();
          latestTranscriptRef.current = combined;
          onTranscriptChange(combined);
          setShowTeluguSwitchHint(false);
        }
        setInterimText(interim.trim());
      };

      recognition.onnomatch = () => {
        // Never wipe already-captured transcript text on transient nomatch
        if (
          selectedLangRef.current === 'en-IN' &&
          latestTranscriptRef.current.trim().length === 0
        ) {
          setShowTeluguSwitchHint(true);
        }
      };

      recognition.onerror = (event) => {
        if (event.error === 'no-speech' || event.error === 'nomatch') {
          // Preserve accumulated transcript during brief mid-sentence pauses
          if (
            selectedLangRef.current === 'en-IN' &&
            latestTranscriptRef.current.trim().length === 0
          ) {
            setShowTeluguSwitchHint(true);
          }
          return;
        }
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setSpeechNotice(
            'Microphone permission was denied. Allow mic access or try one of the voice presets below.',
          );
        } else if (event.error !== 'aborted') {
          setSpeechNotice(
            'Could not capture microphone audio. Try typing or clicking a voice preset below.',
          );
        }
        restartLangRef.current = null;
        setIsListening(false);
        setInterimText('');
      };

      recognition.onend = () => {
        const pendingLang = restartLangRef.current;
        if (pendingLang) {
          restartLangRef.current = null;
          startListening(pendingLang);
          return;
        }
        setIsListening(false);
        setInterimText('');
        const finalCaptured = latestTranscriptRef.current.trim();
        if (finalCaptured.length > 0) {
          void onParseTranscript(finalCaptured, selectedLangRef.current);
        } else if (selectedLangRef.current === 'en-IN') {
          setShowTeluguSwitchHint(true);
        }
      };

      usedMicRef.current = true;
      recognitionRef.current = recognition;
      setActiveSampleId(null);
      recognition.start();
      setIsListening(true);
    } catch {
      setSpeechNotice(
        'Unable to initialize Web Speech API. Type your plan or pick a voice preset below.',
      );
      setIsListening(false);
    }
  };

  const stopListening = () => {
    restartLangRef.current = null;
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsListening(false);
  };

  const handleLanguageSelect = (langCode: VoiceLanguageCode) => {
    setSelectedLang(langCode);
    selectedLangRef.current = langCode;
    if (langCode === 'en-IN') {
      setShowRegional(false);
    } else {
      setShowRegional(true);
      setShowTeluguSwitchHint(false);
      usedMicRef.current = false;
    }
    if (isListening && recognitionRef.current) {
      restartLangRef.current = langCode;
      try {
        recognitionRef.current.stop();
      } catch {
        restartLangRef.current = null;
        startListening(langCode);
      }
    }
  };

  const handleExperimentalToggleOrCycle = () => {
    if (!showRegional) {
      setShowRegional(true);
      if (selectedLang === 'en-IN' && EXPERIMENTAL_LANGS[0]) {
        handleLanguageSelect(EXPERIMENTAL_LANGS[0].code);
      }
      return;
    }
    const currentIdx = EXPERIMENTAL_LANGS.findIndex((l) => l.code === selectedLang);
    const nextLang = EXPERIMENTAL_LANGS[(currentIdx + 1) % EXPERIMENTAL_LANGS.length];
    if (nextLang) {
      handleLanguageSelect(nextLang.code);
    }
  };

  const handleSampleClick = async (sample: VoiceSampleChip) => {
    if (isListening) {
      stopListening();
    }
    usedMicRef.current = false;
    setSpeechNotice(null);
    setShowTeluguSwitchHint(false);
    setActiveSampleId(sample.id);
    latestTranscriptRef.current = sample.transcript;
    onTranscriptChange(sample.transcript);
    await onParseTranscript(sample.transcript, selectedLang);
  };

  const displayValue = interimText
    ? `${transcript}${transcript.trim() ? ' ' : ''}${interimText}`
    : transcript;

  const activeState: VoiceStreamStatus = isListening ? 'Listening' : streamStatus;
  const shouldShowTeluguHint =
    showTeluguSwitchHint ||
    (usedMicRef.current &&
      selectedLang === 'en-IN' &&
      streamStatus === 'Low Confidence' &&
      !isListening);

  const stateBadgeStyle =
    activeState === 'Listening' || activeState === 'Parsed'
      ? 'border-[#2563EB]/30 bg-[#EFF6FF] text-[#1D4ED8]'
      : activeState === 'Low Confidence' || activeState === 'Needs Clarification'
        ? 'border-[#D97706]/35 bg-[#FFFBEB] text-[#B45309]'
        : 'border-[#E4E0D8] bg-[#FAF9F6] text-[#5C5A54]';

  return (
    <section
      aria-labelledby="voice-capture-heading"
      className="flex h-full flex-col justify-between rounded-2xl border border-[#E4E0D8] bg-[#FFFFFF] shadow-[0_1px_3px_rgba(20,20,19,0.04)]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E0D8] px-5 py-3.5">
        <span className="text-sm font-semibold tracking-tight text-[#141413]">
          Voice Capture
        </span>
        <span
          data-testid="voice-stream-state"
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors duration-150 ${stateBadgeStyle}`}
        >
          {activeState === 'Listening' && (
            <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB]" aria-hidden="true" />
          )}
          <span>{activeState}</span>
        </span>
      </div>

      {/* Tactile Mic Stage + Editable Transcript */}
      <div className="grid flex-1 grid-cols-1 divide-y divide-[#E4E0D8] md:grid-cols-12 md:divide-x md:divide-y-0">
        {/* Left: Tactile Mic Stage */}
        <div className="flex flex-col items-center justify-center bg-[#FAF9F6] px-5 py-6 text-center md:col-span-5">
          <div className="relative flex items-center justify-center">
            {isListening && (
              <span
                aria-hidden="true"
                className="absolute h-24 w-24 rounded-full bg-[#2563EB]/15 transition-transform duration-200"
              />
            )}
            <button
              type="button"
              onClick={isListening ? stopListening : () => startListening()}
              aria-label={isListening ? 'Stop voice capture' : 'Tap to speak your schedule'}
              aria-pressed={isListening}
              className={`relative z-10 flex h-20 w-20 items-center justify-center rounded-full transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB] ${
                isListening
                  ? 'bg-[#1D4ED8] text-[#FFFFFF] ring-4 ring-[#2563EB]/25 shadow-[0_8px_20px_rgba(37,99,235,0.28)]'
                  : 'bg-[#2563EB] text-[#FFFFFF] ring-4 ring-[#2563EB]/10 shadow-[0_6px_16px_rgba(37,99,235,0.22)] hover:-translate-y-0.5 hover:bg-[#1D4ED8] hover:shadow-[0_10px_22px_rgba(37,99,235,0.28)]'
              }`}
            >
              {isListening ? (
                <Square className="h-6 w-6 fill-current" aria-hidden="true" />
              ) : (
                <Mic className="h-7 w-7" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* Audio Level Bars */}
          <div
            aria-hidden="true"
            className="mt-4 flex h-7 items-center justify-center gap-1.5"
          >
            {WAVEFORM_BARS.map((bar, idx) => (
              <span
                key={idx}
                style={isListening ? { animationDelay: bar.delay } : undefined}
                className={`w-1 rounded-full transition-colors duration-150 ${bar.heightClass} ${
                  isListening ? 'aura-wave-bar bg-[#2563EB]' : 'bg-[#D6D1C7]'
                }`}
              />
            ))}
          </div>

          <h1
            id="voice-capture-heading"
            className="mt-2.5 text-lg font-bold leading-snug tracking-tight text-[#141413]"
          >
            {isListening ? 'Listening… Tap to finish' : 'Speak your day naturally'}
          </h1>

          {/* Compact Two-Pill Voice Language Selector */}
          <div className="mt-3.5 flex flex-col items-center gap-2">
            <div
              role="group"
              aria-label="Voice recognition language"
              className="flex flex-wrap items-center justify-center gap-1.5"
            >
              <button
                type="button"
                title="Officially supported via local Web Speech"
                aria-pressed={selectedLang === 'en-IN'}
                data-lang="en-IN"
                onClick={() => handleLanguageSelect('en-IN')}
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-all duration-150 whitespace-nowrap shrink-0 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
                  selectedLang === 'en-IN'
                    ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8] font-semibold shadow-[0_1px_2px_rgba(37,99,235,0.12)]'
                    : 'border-[#E4E0D8] bg-[#FFFFFF] text-[#5C5A54] hover:border-[#2563EB]/45 hover:text-[#141413]'
                }`}
              >
                English / Hinglish
              </button>

              <button
                type="button"
                aria-expanded={showRegional}
                aria-pressed={EXPERIMENTAL_LANGS.some((l) => l.code === selectedLang)}
                onClick={handleExperimentalToggleOrCycle}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-all duration-150 whitespace-nowrap shrink-0 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706] ${
                  showRegional || EXPERIMENTAL_LANGS.some((l) => l.code === selectedLang)
                    ? 'border-[#D97706]/50 bg-[#FFFBEB] text-[#92400E] font-semibold shadow-[0_1px_2px_rgba(217,119,6,0.10)]'
                    : 'border-dashed border-[#D4CFC5] bg-[#FFFFFF] text-[#5C5A54] hover:border-[#141413]/30 hover:text-[#141413]'
                }`}
              >
                <span>Experimental regional</span>
                {EXPERIMENTAL_LANGS.some((l) => l.code === selectedLang) && (
                  <span className="rounded bg-[#FEF3C7] px-1 py-0 text-[10px] font-semibold text-[#B45309]">
                    {selectedLang}
                  </span>
                )}
              </button>
            </div>

            {(showRegional || EXPERIMENTAL_LANGS.some((l) => l.code === selectedLang)) && (
              <div
                data-testid="experimental-regional-langs"
                className="flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-[#D97706]/25 bg-[#FFFBEB]/60 px-2.5 py-2"
              >
                <div className="mb-0.5 flex w-full items-center justify-center gap-1.5">
                  <span className="rounded-full border border-[#D97706]/35 bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#92400E]">
                    Experimental
                  </span>
                  <span className="text-[10px] font-medium text-[#92400E]">
                    Varies by browser &amp; OS
                  </span>
                </div>
                {EXPERIMENTAL_LANGS.map((lang) => {
                  const isSelected = selectedLang === lang.code;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      title={lang.title}
                      aria-pressed={isSelected}
                      data-lang={lang.code}
                      onClick={() => handleLanguageSelect(lang.code)}
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-medium transition-all duration-150 whitespace-nowrap shrink-0 active:scale-95 ${
                        isSelected
                          ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                          : 'border-[#E4E0D8] bg-[#FFFFFF] text-[#5C5A54] hover:border-[#2563EB]/45 hover:text-[#141413]'
                      }`}
                    >
                      {lang.label}
                    </button>
                  );
                })}
              </div>
            )}

            <p
              data-testid="voice-language-scope-note"
              className="max-w-[36ch] text-[10.5px] leading-snug text-[#78756E]"
            >
              English and Hinglish are officially supported via local Web Speech recognition; other regional languages vary by browser and OS.
            </p>
          </div>
        </div>

        {/* Right: Editable Transcript + Actions */}
        <div className="flex flex-col justify-between p-5 md:col-span-7">
          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="voice-transcript-input"
                className="text-xs font-semibold text-[#5C5A54]"
              >
                Live Transcript
              </label>
              {interimText && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB]">
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Capturing interim speech…</span>
                </span>
              )}
            </div>

            <textarea
              ref={textareaRef}
              id="voice-transcript-input"
              rows={4}
              value={displayValue}
              onChange={(e) => {
                usedMicRef.current = false;
                setActiveSampleId(null);
                setShowTeluguSwitchHint(false);
                latestTranscriptRef.current = e.target.value;
                onTranscriptChange(e.target.value);
              }}
              placeholder='Speak or type: "Today I will reach home by 2:30. After going home study for 2 hours for DBMS..."'
              className="mt-2 w-full resize-none rounded-xl border border-[#E4E0D8] bg-[#FAF9F6] px-3.5 py-3 text-sm leading-relaxed text-[#141413] placeholder:text-[#8A867E] transition-all duration-150 focus:border-[#2563EB] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
            />

            {speechNotice && (
              <p
                className="mt-2 rounded-lg border border-[#D97706]/35 bg-[#FFFBEB] px-3 py-2 text-xs font-medium text-[#92400E]"
                role="status"
              >
                {speechNotice}
              </p>
            )}

            {shouldShowTeluguHint && !speechNotice && (
              <div
                data-testid="telugu-switch-hint"
                role="status"
                className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2563EB]/25 bg-[#EFF6FF] px-3 py-2 text-xs text-[#1E3A8A]"
              >
                <span className="leading-snug">{TELUGU_SWITCH_HINT_TEXT}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleLanguageSelect('hi-IN')}
                    className="inline-flex items-center rounded-md border border-[#D97706]/35 bg-[#FFFBEB] px-2.5 py-1 text-[11px] font-semibold text-[#92400E] hover:bg-[#FEF3C7] active:scale-[0.98] transition-all duration-150 whitespace-nowrap"
                  >
                    Try हिंदी (Experimental)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLanguageSelect('te-IN')}
                    className="inline-flex items-center rounded-md border border-[#D97706]/35 bg-[#FFFBEB] px-2.5 py-1 text-[11px] font-semibold text-[#92400E] hover:bg-[#FEF3C7] active:scale-[0.98] transition-all duration-150 whitespace-nowrap"
                  >
                    Try తెలుగు (Experimental)
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={parsing || !transcript.trim()}
              onClick={() => onParseTranscript(transcript, selectedLang)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-[#FFFFFF] shadow-[0_2px_8px_rgba(37,99,235,0.22)] hover:-translate-y-0.5 hover:bg-[#1D4ED8] active:scale-[0.98] disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40 transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
            >
              <span>{parsing ? 'Parsing…' : 'Parse Voice Plan'}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            {transcript.trim().length > 0 && (
              <button
                type="button"
                onClick={() => {
                  usedMicRef.current = false;
                  setActiveSampleId(null);
                  setSpeechNotice(null);
                  setShowTeluguSwitchHint(false);
                  latestTranscriptRef.current = '';
                  onClear();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E0D8] bg-[#FFFFFF] px-3.5 py-2.5 text-xs font-medium text-[#5C5A54] hover:border-[#141413]/30 hover:text-[#141413] active:scale-[0.98] transition-all duration-150 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Quick Voice Sample Presets */}
      <div className="rounded-b-2xl border-t border-[#E4E0D8] bg-[#FAF9F6] px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-medium text-[#5C5A54]">Try a voice preset:</span>
          {VOICE_SAMPLES.map((sample) => {
            const isSelected = activeSampleId === sample.id;
            return (
              <button
                key={sample.id}
                type="button"
                onClick={() => void handleSampleClick(sample)}
                className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] whitespace-nowrap shrink-0 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
                  isSelected
                    ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                    : 'border-[#E4E0D8] bg-[#FFFFFF] text-[#5C5A54] hover:-translate-y-0.5 hover:border-[#2563EB]/45 hover:text-[#141413]'
                }`}
              >
                <span>{sample.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
