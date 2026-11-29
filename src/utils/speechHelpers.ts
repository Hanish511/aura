export interface SpeechAlternativeInput {
  transcript: string;
  confidence?: number;
}

const DOMAIN_SIGNAL_REGEX =
  /(?:\d{1,2}(?::\d{2})?|[\u0C00-\u0C7F]|[\u0900-\u097F]|[\u0B80-\u0BFF]|[\u0C80-\u0CFF]|[\u0D00-\u0D7F]|\b(?:repu|ivala|eeroju|eroju|podunna|udayam|madhyahnam|sayantram|ratri|intiki|cheyali|chadvali|rayali|assignment|exam|class|dsa|project|submit|revise|practice|study|home)\b)/gi;

export function selectBestSpeechAlternative(
  alternatives: ReadonlyArray<SpeechAlternativeInput>,
): string {
  const capped = alternatives.slice(0, 3);
  let bestText = '';
  let bestScore = -1;

  for (const alt of capped) {
    const text = (alt?.transcript ?? '').trim();
    if (!text) continue;

    const baseConfidence =
      typeof alt.confidence === 'number' && Number.isFinite(alt.confidence)
        ? alt.confidence
        : 0.5;
    const signalMatches = text.match(DOMAIN_SIGNAL_REGEX)?.length ?? 0;
    const wordCount = text.split(/\s+/).filter(Boolean).length;
    const score = baseConfidence + signalMatches * 0.25 + Math.min(wordCount, 8) * 0.02;

    if (score > bestScore) {
      bestScore = score;
      bestText = text;
    }
  }

  return bestText;
}
