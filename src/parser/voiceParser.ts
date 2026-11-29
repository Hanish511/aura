import type {
  DayScope,
  LanguageMix,
  NormalizedTerm,
  ParsedTask,
  ParseVoiceResponse,
  ProposedBlock,
  RoutineAnchors,
  RoutineOverride,
  TaskKind,
  VoiceLanguageCode,
} from '../types/aura.ts';

export const DEFAULT_ANCHORS: RoutineAnchors = {
  wake: '07:00',
  college: '09:00',
  reachHome: '16:30',
  freshenUpMinutes: 30,
  sleep: '23:00',
};

export const TONIGHT_QUICK_PICKS = ['20:00', '21:00', '21:30', '22:00'];
export const EVENING_QUICK_PICKS = ['17:30', '18:00', '18:30', '19:00'];
export const AFTERNOON_QUICK_PICKS = ['13:30', '14:00', '15:00', '16:00'];

export const CHATTER_WARNING_MESSAGE =
  "Couldn't spot a clear task or schedule update in that — try saying something like 'Revise OS notes tonight' or 'Reaching home by 3 PM'.";

export function timeToMinutes(hhmm: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return 0;
  const h = Number(match[1]);
  const m = Number(match[2]);
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTime12h(hhmm: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return hhmm;
  let h = Number(match[1]);
  const m = Number(match[2]);
  const period = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  if (h === 0) h = 12;
  return m === 0 ? `${h}:00 ${period}` : `${h}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatCompactTime12h(hhmm: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return hhmm;
  let h = Number(match[1]);
  const m = Number(match[2]);
  const period = h >= 12 ? 'pm' : 'am';
  h = h % 12;
  if (h === 0) h = 12;
  return m === 0 ? `${h} ${period}` : `${h}:${String(m).padStart(2, '0')} ${period}`;
}

function makeId(prefix: string, index: number, seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return `${prefix}-${index}-${Math.abs(hash).toString(36)}`;
}

type ConcreteMix = Exclude<LanguageMix, 'English' | 'Multilingual'>;

interface DictionaryReplacement {
  pattern: RegExp;
  english: string;
  originalLabel: string;
  normalizedLabel: string;
  lang: ConcreteMix;
}

const CODE_SWITCH_TERMS: DictionaryReplacement[] = [
  // Telugu script (multi-word phrases before single words)
  {
    pattern: /ఈ\s*రోజు\s*రాత్రి|ఈరోజు\s*రాత్రి/gu,
    english: 'tonight',
    originalLabel: 'ఈరోజు రాత్రి',
    normalizedLabel: 'Tonight',
    lang: 'Tenglish',
  },
  {
    pattern: /రేపు/gu,
    english: 'tomorrow',
    originalLabel: 'రేపు',
    normalizedLabel: 'Tomorrow',
    lang: 'Tenglish',
  },
  {
    pattern: /ఈ\s*రోజు|ఈరోజు/gu,
    english: 'today',
    originalLabel: 'ఈరోజు',
    normalizedLabel: 'Today',
    lang: 'Tenglish',
  },
  {
    pattern: /రాత్రి/gu,
    english: 'tonight',
    originalLabel: 'రాత్రి',
    normalizedLabel: 'Tonight',
    lang: 'Tenglish',
  },
  {
    pattern: /ఉదయం/gu,
    english: 'morning',
    originalLabel: 'ఉదయం',
    normalizedLabel: 'Morning',
    lang: 'Tenglish',
  },
  {
    pattern: /మధ్యాహ్నం/gu,
    english: 'afternoon',
    originalLabel: 'మధ్యాహ్నం',
    normalizedLabel: 'Afternoon',
    lang: 'Tenglish',
  },
  {
    pattern: /సాయంత్రం/gu,
    english: 'evening',
    originalLabel: 'సాయంత్రం',
    normalizedLabel: 'Evening',
    lang: 'Tenglish',
  },
  {
    pattern: /ఇంటికి\s*(?:వచ్చిన\s*)?తర్వాత/gu,
    english: 'after reaching home',
    originalLabel: 'ఇంటికి తర్వాత',
    normalizedLabel: 'After reaching home',
    lang: 'Tenglish',
  },
  {
    pattern: /ఇంటికి\s*(?:వస్తాను|వెళ్తాను|చేరుకుంటాను)/gu,
    english: 'reach home',
    originalLabel: 'ఇంటికి వస్తాను',
    normalizedLabel: 'Reach home',
    lang: 'Tenglish',
  },
  {
    pattern: /ఇంటికి/gu,
    english: 'reach home',
    originalLabel: 'ఇంటికి',
    normalizedLabel: 'Reach home',
    lang: 'Tenglish',
  },
  {
    pattern: /తర్వాత/gu,
    english: 'after',
    originalLabel: 'తర్వాత',
    normalizedLabel: 'After',
    lang: 'Tenglish',
  },
  {
    pattern: /(\d+(?:\.\d+)?)\s*గంటలు/gu,
    english: '$1 hours',
    originalLabel: 'గంటలు',
    normalizedLabel: 'Hours',
    lang: 'Tenglish',
  },
  {
    pattern: /(\d{1,2}(?::\d{2})?(?:\s*(?:a\.?m\.?|p\.?m\.?))?)\s*(?:గంటలకు|గంటకు|కి|కు)/giu,
    english: 'at $1',
    originalLabel: 'కి / కు',
    normalizedLabel: 'At time',
    lang: 'Tenglish',
  },
  {
    pattern: /(\d{1,2}(?::\d{2})?(?:\s*(?:a\.?m\.?|p\.?m\.?))?)\s*(?:లోపు|లోపల)/giu,
    english: 'by $1',
    originalLabel: 'లోపు',
    normalizedLabel: 'By time',
    lang: 'Tenglish',
  },
  {
    pattern: /(?:సబ్మిట్|submit)\s*(?:చెయ్యాలి|చేయాలి)/giu,
    english: 'submit',
    originalLabel: 'submit చేయాలి',
    normalizedLabel: 'Submit',
    lang: 'Tenglish',
  },
  {
    pattern: /(?:ఫినిష్|finish)\s*(?:చెయ్యాలి|చేయాలి)/giu,
    english: 'finish',
    originalLabel: 'finish చేయాలి',
    normalizedLabel: 'Finish',
    lang: 'Tenglish',
  },
  {
    pattern: /(?:కంప్లీట్|complete)\s*(?:చెయ్యాలి|చేయాలి)/giu,
    english: 'complete',
    originalLabel: 'complete చేయాలి',
    normalizedLabel: 'Complete',
    lang: 'Tenglish',
  },
  {
    pattern: /(?:ప్రిపేర్|prepare)\s*అవ్వాలి/giu,
    english: 'need to prepare',
    originalLabel: 'prepare అవ్వాలి',
    normalizedLabel: 'Prepare',
    lang: 'Tenglish',
  },
  {
    pattern: /చదవాలి|చదువుకోవాలి/gu,
    english: 'need to study',
    originalLabel: 'చదవాలి',
    normalizedLabel: 'Study',
    lang: 'Tenglish',
  },
  {
    pattern: /రాయాలి/gu,
    english: 'need to write',
    originalLabel: 'రాయాలి',
    normalizedLabel: 'Write',
    lang: 'Tenglish',
  },
  {
    pattern: /చెయ్యాలి|చేయాలి/gu,
    english: 'need to do',
    originalLabel: 'చేయాలి',
    normalizedLabel: 'Task action',
    lang: 'Tenglish',
  },
  {
    pattern: /గుర్తు\s*చేయి|గుర్తుపెట్టుకో/gu,
    english: 'remind me',
    originalLabel: 'గుర్తు చేయి',
    normalizedLabel: 'Remind',
    lang: 'Tenglish',
  },

  // Romanized Tenglish + common en-IN ASR phonetic mishearings
  {
    pattern: /\b(?:eeroju|eroju|ivala|ivvala)\s+(?:raatri|ratri)\b/gi,
    english: 'tonight',
    originalLabel: 'eeroju raatri',
    normalizedLabel: 'Tonight',
    lang: 'Tenglish',
  },
  {
    pattern: /\b(?:repu|raypu)\b/gi,
    english: 'tomorrow',
    originalLabel: 'repu',
    normalizedLabel: 'Tomorrow',
    lang: 'Tenglish',
  },
  {
    // Common en-IN ASR mishearing of "repu" as "repo" when in schedule/time context
    pattern:
      /(?<!git\s)(?<!code\s)(?<!github\s)(?<!my\s)(?<!the\s)\brepo\b(?=\s+(?:morning|afternoon|evening|night|tonight|podunna|udayam|sayantram|sayanthram|ratri|raatri|\d|at|by|intiki|home|reach|i\s+have|study|submit|finish|write|revise|prepare|need|lab|assignment|exam|quiz|notes|class))/gi,
    english: 'tomorrow',
    originalLabel: 'repo',
    normalizedLabel: 'Tomorrow',
    lang: 'Tenglish',
  },
  {
    pattern: /\b(?:ee\s*roju|eroju|eeroju|ivvala|ivala)\b/gi,
    english: 'today',
    originalLabel: 'ivala',
    normalizedLabel: 'Today',
    lang: 'Tenglish',
  },
  {
    // Common en-IN ASR mishearing of "ivala" as "evaru" in time/task context
    pattern:
      /\bevaru\b(?=\s+(?:morning|afternoon|evening|night|tonight|podunna|udayam|madhyahnam|sayantram|sayanthram|ratri|raatri|intiki|home|reach|\d|at|by|study|submit|write|finish|prepare|assignment|lab|exam|quiz|notes|slides|need|have))/gi,
    english: 'today',
    originalLabel: 'evaru',
    normalizedLabel: 'Today',
    lang: 'Tenglish',
  },
  {
    pattern: /\braa?tri\b/gi,
    english: 'tonight',
    originalLabel: 'ratri',
    normalizedLabel: 'Tonight',
    lang: 'Tenglish',
  },
  {
    pattern: /\b(?:podunna|udhayam|udayam)\b/gi,
    english: 'morning',
    originalLabel: 'podunna',
    normalizedLabel: 'Morning',
    lang: 'Tenglish',
  },
  {
    pattern: /\bmadhyahnam\b/gi,
    english: 'afternoon',
    originalLabel: 'madhyahnam',
    normalizedLabel: 'Afternoon',
    lang: 'Tenglish',
  },
  {
    pattern: /\b(?:sayantram|sayanthram|sign\s+tram)\b/gi,
    english: 'evening',
    originalLabel: 'sayantram',
    normalizedLabel: 'Evening',
    lang: 'Tenglish',
  },
  {
    pattern: /\b(?:intiki|in\s+tiki|in\s+ticky)\s+(?:vachaka|vachina\s+tarvata|tarvata|taruvata|tarwata)\b/gi,
    english: 'after reaching home',
    originalLabel: 'intiki vachaka',
    normalizedLabel: 'After reaching home',
    lang: 'Tenglish',
  },
  {
    pattern: /\b(?:intiki|in\s+tiki|in\s+ticky)\s+(?:vastanu|vasthanu|veltanu|reach(?:\s+avutanu)?)\b/gi,
    english: 'reach home',
    originalLabel: 'intiki vastanu',
    normalizedLabel: 'Reach home',
    lang: 'Tenglish',
  },
  {
    pattern: /\b(?:intiki|in\s+tiki|in\s+ticky)\b/gi,
    english: 'reach home',
    originalLabel: 'intiki',
    normalizedLabel: 'Reach home',
    lang: 'Tenglish',
  },
  {
    pattern: /\b(?:tarvata|taruvata|tarwata)\b/gi,
    english: 'after',
    originalLabel: 'tarvata',
    normalizedLabel: 'After',
    lang: 'Tenglish',
  },
  {
    pattern: /\b(\d+(?:\.\d+)?)\s*(?:gantalu|ganta)\b/gi,
    english: '$1 hours',
    originalLabel: 'gantalu',
    normalizedLabel: 'Hours',
    lang: 'Tenglish',
  },
  {
    pattern: /(\d{1,2}(?::\d{2})?(?:\s*(?:a\.?m\.?|p\.?m\.?))?)\s*-?\s*(?:gantalaki|gantaki|ki)\b/gi,
    english: 'at $1',
    originalLabel: '-ki',
    normalizedLabel: 'At time',
    lang: 'Tenglish',
  },
  {
    pattern: /(\d{1,2}(?::\d{2})?(?:\s*(?:a\.?m\.?|p\.?m\.?))?)\s*-?\s*lopu\b/gi,
    english: 'by $1',
    originalLabel: 'lopu',
    normalizedLabel: 'By time',
    lang: 'Tenglish',
  },
  {
    pattern: /\bsubmit\s+(?:cheyyali|cheyali)\b/gi,
    english: 'submit',
    originalLabel: 'submit cheyali',
    normalizedLabel: 'Submit',
    lang: 'Tenglish',
  },
  {
    pattern: /\bfinish\s+(?:cheyyali|cheyali)\b/gi,
    english: 'finish',
    originalLabel: 'finish cheyali',
    normalizedLabel: 'Finish',
    lang: 'Tenglish',
  },
  {
    pattern: /\bcomplete\s+(?:cheyyali|cheyali)\b/gi,
    english: 'complete',
    originalLabel: 'complete cheyali',
    normalizedLabel: 'Complete',
    lang: 'Tenglish',
  },
  {
    pattern: /\bprepare\s+(?:avvali|avali)\b/gi,
    english: 'need to prepare',
    originalLabel: 'prepare avvali',
    normalizedLabel: 'Prepare',
    lang: 'Tenglish',
  },
  {
    pattern: /\b(?:chadvali|chadavali|chaduvukovali)\b/gi,
    english: 'need to study',
    originalLabel: 'chadvali',
    normalizedLabel: 'Study',
    lang: 'Tenglish',
  },
  {
    pattern: /\braa?yali\b/gi,
    english: 'need to write',
    originalLabel: 'rayali',
    normalizedLabel: 'Write',
    lang: 'Tenglish',
  },
  {
    pattern: /\b(?:cheyyali|cheyali)\b/gi,
    english: 'need to do',
    originalLabel: 'cheyali',
    normalizedLabel: 'Task action',
    lang: 'Tenglish',
  },
  {
    pattern: /\bgurtu\s*(?:cheyi|cheyyi|pettuko)\b/gi,
    english: 'remind me',
    originalLabel: 'gurtu cheyi',
    normalizedLabel: 'Remind',
    lang: 'Tenglish',
  },

  // Hindi Devanagari script
  {
    pattern: /आज\s*रात\s*को|आज\s*रात/gu,
    english: 'tonight',
    originalLabel: 'आज रात को',
    normalizedLabel: 'Tonight',
    lang: 'Hinglish',
  },
  {
    pattern: /आज/gu,
    english: 'today',
    originalLabel: 'आज',
    normalizedLabel: 'Today',
    lang: 'Hinglish',
  },
  {
    pattern: /कल/gu,
    english: 'tomorrow',
    originalLabel: 'कल',
    normalizedLabel: 'Tomorrow',
    lang: 'Hinglish',
  },
  {
    pattern: /सुबह/gu,
    english: 'morning',
    originalLabel: 'सुबह',
    normalizedLabel: 'Morning',
    lang: 'Hinglish',
  },
  {
    pattern: /दोपहर/gu,
    english: 'afternoon',
    originalLabel: 'दोपहर',
    normalizedLabel: 'Afternoon',
    lang: 'Hinglish',
  },
  {
    pattern: /शाम/gu,
    english: 'evening',
    originalLabel: 'शाम',
    normalizedLabel: 'Evening',
    lang: 'Hinglish',
  },
  {
    pattern: /रात/gu,
    english: 'tonight',
    originalLabel: 'रात',
    normalizedLabel: 'Tonight',
    lang: 'Hinglish',
  },
  {
    pattern: /(?:घर|ghar)\s*(?:को|ko)?\s*(?:जाने|पहुंचने|पहुँचने|आने)\s*(?:के\s*बाद|ke\s*baad)/giu,
    english: 'after reaching home',
    originalLabel: 'घर जाने के बाद',
    normalizedLabel: 'After reaching home',
    lang: 'Hinglish',
  },
  {
    pattern: /(?:जाने|पहुंचने|पहुँचने|आने)\s+के\s+बाद/gu,
    english: 'after reaching home',
    originalLabel: 'जाने के बाद',
    normalizedLabel: 'After reaching home',
    lang: 'Hinglish',
  },
  {
    pattern: /उसके\s+बाद|बाद\s+में|फिर/gu,
    english: 'after',
    originalLabel: 'उसके बाद',
    normalizedLabel: 'After',
    lang: 'Hinglish',
  },
  {
    pattern: /(?:^|\s)के\s+बाद(?=\s|$)/gu,
    english: 'after',
    originalLabel: 'के बाद',
    normalizedLabel: 'After',
    lang: 'Hinglish',
  },
  {
    pattern:
      /घर\s*(?:आऊं?ग[ाी]|आउंग[ाी]|पहुंचूं?ग[ाी]|पहुँचूं?ग[ाी]|जाऊं?ग[ाी]|जाउंग[ाी])/gu,
    english: 'reach home',
    originalLabel: 'घर आऊंगा',
    normalizedLabel: 'Reach home',
    lang: 'Hinglish',
  },
  {
    pattern: /सबमिट\s*(?:करना|करनी|करने)?\s*(?:है)?|सब्मिट\s*(?:करना|करनी|करने)?\s*(?:है)?/gu,
    english: 'submit',
    originalLabel: 'सबमिट करना है',
    normalizedLabel: 'Submit',
    lang: 'Hinglish',
  },
  {
    pattern: /रिवाइज\s*(?:करना|करनी|करने)?\s*(?:है)?|रिवीजन\s*(?:करना|करनी|करने)\s*(?:है)?/gu,
    english: 'revise',
    originalLabel: 'रिवीजन करना है',
    normalizedLabel: 'Revise',
    lang: 'Hinglish',
  },
  {
    pattern: /कम्प्लीट\s*(?:करना|करनी|करने)?\s*(?:है)?|पूरा\s*(?:करना|करनी|करने)\s*(?:है)?/gu,
    english: 'complete',
    originalLabel: 'पूरा करना है',
    normalizedLabel: 'Complete',
    lang: 'Hinglish',
  },
  {
    pattern: /फिनिश\s*(?:करना|करनी|करने)?\s*(?:है)?|खत्म\s*(?:करना|करनी|करने)\s*(?:है)?/gu,
    english: 'finish',
    originalLabel: 'खत्म करना है',
    normalizedLabel: 'Finish',
    lang: 'Hinglish',
  },
  {
    pattern: /प्रैक्टिस\s*(?:करना|करनी|करने)\s*(?:है)?/gu,
    english: 'practice',
    originalLabel: 'प्रैक्टिस करना है',
    normalizedLabel: 'Practice',
    lang: 'Hinglish',
  },
  {
    pattern: /प्रिपेयर\s*(?:करना|करनी|करने)?\s*(?:है)?|तैयारी\s*(?:करना|करनी|करने)\s*(?:है)?/gu,
    english: 'prepare',
    originalLabel: 'तैयारी करना है',
    normalizedLabel: 'Prepare',
    lang: 'Hinglish',
  },
  {
    pattern: /करना\s*है|करनी\s*है/gu,
    english: 'need to do',
    originalLabel: 'करना है',
    normalizedLabel: 'Task action',
    lang: 'Hinglish',
  },
  {
    pattern: /पढ़ना\s*है|पढ़ना\s*है/gu,
    english: 'need to study',
    originalLabel: 'पढ़ना है',
    normalizedLabel: 'Study',
    lang: 'Hinglish',
  },
  {
    pattern: /लिखना\s*है/gu,
    english: 'need to write',
    originalLabel: 'लिखना है',
    normalizedLabel: 'Write',
    lang: 'Hinglish',
  },
  {
    pattern: /याद\s*दिला(?:ना|ओ|दो)/gu,
    english: 'remind me',
    originalLabel: 'याद दिलाना',
    normalizedLabel: 'Remind',
    lang: 'Hinglish',
  },
  {
    pattern: /बजे/gu,
    english: "o'clock",
    originalLabel: 'बजे',
    normalizedLabel: 'Time marker',
    lang: 'Hinglish',
  },
  {
    pattern: /घंटे|घंटा|घण्टे|घण्टा/gu,
    english: 'hours',
    originalLabel: 'घंटे',
    normalizedLabel: 'Hours',
    lang: 'Hinglish',
  },
  {
    pattern: /मिनट/gu,
    english: 'minutes',
    originalLabel: 'मिनट',
    normalizedLabel: 'Minutes',
    lang: 'Hinglish',
  },
  {
    pattern: /घर/gu,
    english: 'home',
    originalLabel: 'घर',
    normalizedLabel: 'Home',
    lang: 'Hinglish',
  },
  // Devanagari academic & task vocabulary -> clean English titles
  {
    pattern: /फिजिक्स|भौतिकी/gu,
    english: 'Physics',
    originalLabel: 'फिजिक्स',
    normalizedLabel: 'Physics',
    lang: 'Hinglish',
  },
  {
    pattern: /केमिस्ट्री|रसायन/gu,
    english: 'Chemistry',
    originalLabel: 'केमिस्ट्री',
    normalizedLabel: 'Chemistry',
    lang: 'Hinglish',
  },
  {
    pattern: /मैथ्स|मैथ|गणित/gu,
    english: 'Maths',
    originalLabel: 'मैथ्स',
    normalizedLabel: 'Maths',
    lang: 'Hinglish',
  },
  {
    pattern: /बायोलॉजी|जीवविज्ञान/gu,
    english: 'Biology',
    originalLabel: 'बायोलॉजी',
    normalizedLabel: 'Biology',
    lang: 'Hinglish',
  },
  {
    pattern: /एग्जाम|परीक्षा/gu,
    english: 'Exam',
    originalLabel: 'एग्जाम',
    normalizedLabel: 'Exam',
    lang: 'Hinglish',
  },
  {
    pattern: /असाइनमेंट/gu,
    english: 'Assignment',
    originalLabel: 'असाइनमेंट',
    normalizedLabel: 'Assignment',
    lang: 'Hinglish',
  },
  {
    pattern: /प्रोजेक्ट/gu,
    english: 'Project',
    originalLabel: 'प्रोजेक्ट',
    normalizedLabel: 'Project',
    lang: 'Hinglish',
  },
  {
    pattern: /रिवीजन/gu,
    english: 'Revision',
    originalLabel: 'रिवीजन',
    normalizedLabel: 'Revision',
    lang: 'Hinglish',
  },
  {
    pattern: /नोट्स/gu,
    english: 'Notes',
    originalLabel: 'नोट्स',
    normalizedLabel: 'Notes',
    lang: 'Hinglish',
  },
  {
    pattern: /रिकॉर्ड/gu,
    english: 'Record',
    originalLabel: 'रिकॉर्ड',
    normalizedLabel: 'Record',
    lang: 'Hinglish',
  },
  {
    pattern: /कोडिंग/gu,
    english: 'Coding',
    originalLabel: 'कोडिंग',
    normalizedLabel: 'Coding',
    lang: 'Hinglish',
  },
  {
    pattern: /टेस्ट/gu,
    english: 'Test',
    originalLabel: 'टेस्ट',
    normalizedLabel: 'Test',
    lang: 'Hinglish',
  },
  {
    pattern: /क्विज/gu,
    english: 'Quiz',
    originalLabel: 'क्विज',
    normalizedLabel: 'Quiz',
    lang: 'Hinglish',
  },
  {
    pattern: /होमवर्क/gu,
    english: 'Homework',
    originalLabel: 'होमवर्क',
    normalizedLabel: 'Homework',
    lang: 'Hinglish',
  },
  {
    pattern: /लैब/gu,
    english: 'Lab',
    originalLabel: 'लैब',
    normalizedLabel: 'Lab',
    lang: 'Hinglish',
  },
  {
    pattern: /क्लास/gu,
    english: 'Class',
    originalLabel: 'क्लास',
    normalizedLabel: 'Class',
    lang: 'Hinglish',
  },
  {
    pattern: /लेक्चर/gu,
    english: 'Lecture',
    originalLabel: 'लेक्चर',
    normalizedLabel: 'Lecture',
    lang: 'Hinglish',
  },
  {
    pattern: /प्रेजेंटेशन/gu,
    english: 'Presentation',
    originalLabel: 'प्रेजेंटेशन',
    normalizedLabel: 'Presentation',
    lang: 'Hinglish',
  },
  {
    pattern: /रिपोर्ट/gu,
    english: 'Report',
    originalLabel: 'रिपोर्ट',
    normalizedLabel: 'Report',
    lang: 'Hinglish',
  },
  {
    pattern: /चैप्टर/gu,
    english: 'Chapter',
    originalLabel: 'चैप्टर',
    normalizedLabel: 'Chapter',
    lang: 'Hinglish',
  },
  {
    pattern: /सिलेबस/gu,
    english: 'Syllabus',
    originalLabel: 'सिलेबस',
    normalizedLabel: 'Syllabus',
    lang: 'Hinglish',
  },
  {
    pattern: /प्रैक्टिस/gu,
    english: 'Practice',
    originalLabel: 'प्रैक्टिस',
    normalizedLabel: 'Practice',
    lang: 'Hinglish',
  },
  {
    pattern: /पेपर/gu,
    english: 'Paper',
    originalLabel: 'पेपर',
    normalizedLabel: 'Paper',
    lang: 'Hinglish',
  },
  {
    pattern: /ट्यूशन/gu,
    english: 'Tuition',
    originalLabel: 'ट्यूशन',
    normalizedLabel: 'Tuition',
    lang: 'Hinglish',
  },

  // Romanized Hinglish
  {
    pattern: /\baaj\s+raat(?:\s+ko)?\b|\baaj\s+rat(?:\s+ko)?\b/gi,
    english: 'tonight',
    originalLabel: 'aaj raat',
    normalizedLabel: 'Tonight',
    lang: 'Hinglish',
  },
  {
    pattern: /\baaj\b/gi,
    english: 'today',
    originalLabel: 'aaj',
    normalizedLabel: 'Today',
    lang: 'Hinglish',
  },
  {
    pattern: /\bkal\b/gi,
    english: 'tomorrow',
    originalLabel: 'kal',
    normalizedLabel: 'Tomorrow',
    lang: 'Hinglish',
  },
  {
    pattern: /\bsubah\b/gi,
    english: 'morning',
    originalLabel: 'subah',
    normalizedLabel: 'Morning',
    lang: 'Hinglish',
  },
  {
    pattern: /\bdopahar\b/gi,
    english: 'afternoon',
    originalLabel: 'dopahar',
    normalizedLabel: 'Afternoon',
    lang: 'Hinglish',
  },
  {
    pattern: /\bshaa?m\b/gi,
    english: 'evening',
    originalLabel: 'shaam',
    normalizedLabel: 'Evening',
    lang: 'Hinglish',
  },
  {
    pattern: /\b(?:jaane|jane|pahunchne|aane)\s+ke\s+baad\b/gi,
    english: 'after reaching home',
    originalLabel: 'pahunchne ke baad',
    normalizedLabel: 'After reaching home',
    lang: 'Hinglish',
  },
  {
    pattern: /\b(?:uske\s+baad|ke\s+baad|baad\s+mein|phir)\b/gi,
    english: 'after',
    originalLabel: 'uske baad',
    normalizedLabel: 'After',
    lang: 'Hinglish',
  },
  {
    pattern: /\bghar\s+(?:aaung[ai]|aung[ai]|pahunchung[ai]|jaung[ai]|reach)\b/gi,
    english: 'reach home',
    originalLabel: 'ghar pahunchunga',
    normalizedLabel: 'Reach home',
    lang: 'Hinglish',
  },
  {
    pattern: /\b(?:karna|karni|karne)\s+hai\b/gi,
    english: 'need to do',
    originalLabel: 'karna hai',
    normalizedLabel: 'Task action',
    lang: 'Hinglish',
  },
  {
    pattern: /\bpadhna\s+hai\b/gi,
    english: 'need to study',
    originalLabel: 'padhna hai',
    normalizedLabel: 'Study',
    lang: 'Hinglish',
  },
  {
    pattern: /\blikhna\s+hai\b/gi,
    english: 'need to write',
    originalLabel: 'likhna hai',
    normalizedLabel: 'Write',
    lang: 'Hinglish',
  },
  {
    pattern: /\bjama\s+karna(?:\s+hai)?\b/gi,
    english: 'submit',
    originalLabel: 'jama karna',
    normalizedLabel: 'Submit',
    lang: 'Hinglish',
  },
  {
    pattern: /\byaad\s+dila(?:na|do)\b/gi,
    english: 'remind me',
    originalLabel: 'yaad dilana',
    normalizedLabel: 'Remind',
    lang: 'Hinglish',
  },
  {
    pattern: /\bghar\b/gi,
    english: 'home',
    originalLabel: 'ghar',
    normalizedLabel: 'Home',
    lang: 'Hinglish',
  },
  {
    pattern: /\bbaje\b/gi,
    english: "o'clock",
    originalLabel: 'baje',
    normalizedLabel: 'Time marker',
    lang: 'Hinglish',
  },
  {
    pattern: /\b(?:ghante|ghanta)\b/gi,
    english: 'hours',
    originalLabel: 'ghante',
    normalizedLabel: 'Hours',
    lang: 'Hinglish',
  },

  // Tamil script & Romanized Tanglish
  {
    pattern: /இன்று|இன்னிக்கு/gu,
    english: 'today',
    originalLabel: 'இன்று',
    normalizedLabel: 'Today',
    lang: 'Tanglish',
  },
  {
    pattern: /நாளை/gu,
    english: 'tomorrow',
    originalLabel: 'நாளை',
    normalizedLabel: 'Tomorrow',
    lang: 'Tanglish',
  },
  {
    pattern: /காலை/gu,
    english: 'morning',
    originalLabel: 'காலை',
    normalizedLabel: 'Morning',
    lang: 'Tanglish',
  },
  {
    pattern: /மதியம்/gu,
    english: 'afternoon',
    originalLabel: 'மதியம்',
    normalizedLabel: 'Afternoon',
    lang: 'Tanglish',
  },
  {
    pattern: /மாலை/gu,
    english: 'evening',
    originalLabel: 'மாலை',
    normalizedLabel: 'Evening',
    lang: 'Tanglish',
  },
  {
    pattern: /இரவு/gu,
    english: 'tonight',
    originalLabel: 'இரவு',
    normalizedLabel: 'Tonight',
    lang: 'Tanglish',
  },
  {
    pattern: /வீட்டுக்கு/gu,
    english: 'reach home',
    originalLabel: 'வீட்டுக்கு',
    normalizedLabel: 'Reach home',
    lang: 'Tanglish',
  },
  {
    pattern: /(\d{1,2}(?::\d{2})?)\s*மணிக்கு/gu,
    english: 'at $1',
    originalLabel: 'மணிக்கு',
    normalizedLabel: 'At time',
    lang: 'Tanglish',
  },
  {
    pattern: /படிக்கணும்|படிக்க வேண்டும்/gu,
    english: 'need to study',
    originalLabel: 'படிக்கணும்',
    normalizedLabel: 'Study',
    lang: 'Tanglish',
  },
  {
    pattern: /எழுதணும்|எழுத வேண்டும்/gu,
    english: 'need to write',
    originalLabel: 'எழுதணும்',
    normalizedLabel: 'Write',
    lang: 'Tanglish',
  },
  {
    pattern: /செய்யணும்|பண்ணணும்/gu,
    english: 'need to do',
    originalLabel: 'செய்யணும்',
    normalizedLabel: 'Task action',
    lang: 'Tanglish',
  },
  {
    pattern: /\b(?:inru|innikki)\b/gi,
    english: 'today',
    originalLabel: 'innikki',
    normalizedLabel: 'Today',
    lang: 'Tanglish',
  },
  {
    pattern: /\bnaalai\b/gi,
    english: 'tomorrow',
    originalLabel: 'naalai',
    normalizedLabel: 'Tomorrow',
    lang: 'Tanglish',
  },
  {
    pattern: /\bkaalai\b/gi,
    english: 'morning',
    originalLabel: 'kaalai',
    normalizedLabel: 'Morning',
    lang: 'Tanglish',
  },
  {
    pattern: /\bmadhiyam\b/gi,
    english: 'afternoon',
    originalLabel: 'madhiyam',
    normalizedLabel: 'Afternoon',
    lang: 'Tanglish',
  },
  {
    pattern: /\bmaalai\b/gi,
    english: 'evening',
    originalLabel: 'maalai',
    normalizedLabel: 'Evening',
    lang: 'Tanglish',
  },
  {
    pattern: /\biravu\b/gi,
    english: 'tonight',
    originalLabel: 'iravu',
    normalizedLabel: 'Tonight',
    lang: 'Tanglish',
  },
  {
    pattern: /\bveetukku\b/gi,
    english: 'reach home',
    originalLabel: 'veetukku',
    normalizedLabel: 'Reach home',
    lang: 'Tanglish',
  },
  {
    pattern: /(\d{1,2}(?::\d{2})?)\s*manikku\b/gi,
    english: 'at $1',
    originalLabel: 'manikku',
    normalizedLabel: 'At time',
    lang: 'Tanglish',
  },
  {
    pattern: /\bpadikkanum\b/gi,
    english: 'need to study',
    originalLabel: 'padikkanum',
    normalizedLabel: 'Study',
    lang: 'Tanglish',
  },
  {
    pattern: /\bezhudhanum\b/gi,
    english: 'need to write',
    originalLabel: 'ezhudhanum',
    normalizedLabel: 'Write',
    lang: 'Tanglish',
  },
  {
    pattern: /\b(?:seyyanum|pannanum)\b/gi,
    english: 'need to do',
    originalLabel: 'seyyanum',
    normalizedLabel: 'Task action',
    lang: 'Tanglish',
  },

  // Kannada script & Romanized Kanglish
  {
    pattern: /ಇಂದು|ಇವತ್ತು/gu,
    english: 'today',
    originalLabel: 'ಇವತ್ತು',
    normalizedLabel: 'Today',
    lang: 'Kanglish',
  },
  {
    pattern: /ನಾಳೆ/gu,
    english: 'tomorrow',
    originalLabel: 'ನಾಳೆ',
    normalizedLabel: 'Tomorrow',
    lang: 'Kanglish',
  },
  {
    pattern: /ಬೆಳಿಗ್ಗೆ/gu,
    english: 'morning',
    originalLabel: 'ಬೆಳಿಗ್ಗೆ',
    normalizedLabel: 'Morning',
    lang: 'Kanglish',
  },
  {
    pattern: /ಮಧ್ಯಾಹ್ನ/gu,
    english: 'afternoon',
    originalLabel: 'ಮಧ್ಯಾಹ್ನ',
    normalizedLabel: 'Afternoon',
    lang: 'Kanglish',
  },
  {
    pattern: /ಸಂಜೆ/gu,
    english: 'evening',
    originalLabel: 'ಸಂಜೆ',
    normalizedLabel: 'Evening',
    lang: 'Kanglish',
  },
  {
    pattern: /ರಾತ್ರಿ/gu,
    english: 'tonight',
    originalLabel: 'ರಾತ್ರಿ',
    normalizedLabel: 'Tonight',
    lang: 'Kanglish',
  },
  {
    pattern: /ಮನೆಗೆ/gu,
    english: 'reach home',
    originalLabel: 'ಮನೆಗೆ',
    normalizedLabel: 'Reach home',
    lang: 'Kanglish',
  },
  {
    pattern: /(\d{1,2}(?::\d{2})?)\s*ಗಂಟೆಗೆ/gu,
    english: 'at $1',
    originalLabel: 'ಗಂಟೆಗೆ',
    normalizedLabel: 'At time',
    lang: 'Kanglish',
  },
  {
    pattern: /ಓದಬೇಕು/gu,
    english: 'need to study',
    originalLabel: 'ಓದಬೇಕು',
    normalizedLabel: 'Study',
    lang: 'Kanglish',
  },
  {
    pattern: /ಬರೆಯಬೇಕು/gu,
    english: 'need to write',
    originalLabel: 'ಬರೆಯಬೇಕು',
    normalizedLabel: 'Write',
    lang: 'Kanglish',
  },
  {
    pattern: /ಮಾಡಬೇಕು/gu,
    english: 'need to do',
    originalLabel: 'ಮಾಡಬೇಕು',
    normalizedLabel: 'Task action',
    lang: 'Kanglish',
  },
  {
    pattern: /\bivattu\b/gi,
    english: 'today',
    originalLabel: 'ivattu',
    normalizedLabel: 'Today',
    lang: 'Kanglish',
  },
  {
    pattern: /\bbeligge\b/gi,
    english: 'morning',
    originalLabel: 'beligge',
    normalizedLabel: 'Morning',
    lang: 'Kanglish',
  },
  {
    pattern: /\bsanje\b/gi,
    english: 'evening',
    originalLabel: 'sanje',
    normalizedLabel: 'Evening',
    lang: 'Kanglish',
  },
  {
    pattern: /\bmanege\b/gi,
    english: 'reach home',
    originalLabel: 'manege',
    normalizedLabel: 'Reach home',
    lang: 'Kanglish',
  },
  {
    pattern: /(\d{1,2}(?::\d{2})?)\s*gantege\b/gi,
    english: 'at $1',
    originalLabel: 'gantege',
    normalizedLabel: 'At time',
    lang: 'Kanglish',
  },
  {
    pattern: /\bodabeku\b/gi,
    english: 'need to study',
    originalLabel: 'odabeku',
    normalizedLabel: 'Study',
    lang: 'Kanglish',
  },
  {
    pattern: /\bbareyabeku\b/gi,
    english: 'need to write',
    originalLabel: 'bareyabeku',
    normalizedLabel: 'Write',
    lang: 'Kanglish',
  },
  {
    pattern: /\bmadabeku\b/gi,
    english: 'need to do',
    originalLabel: 'madabeku',
    normalizedLabel: 'Task action',
    lang: 'Kanglish',
  },

  // Malayalam script & Romanized Manglish
  {
    pattern: /ഇന്ന്/gu,
    english: 'today',
    originalLabel: 'ഇന്ന്',
    normalizedLabel: 'Today',
    lang: 'Manglish',
  },
  {
    pattern: /നാളെ/gu,
    english: 'tomorrow',
    originalLabel: 'നാളെ',
    normalizedLabel: 'Tomorrow',
    lang: 'Manglish',
  },
  {
    pattern: /രാവിലെ/gu,
    english: 'morning',
    originalLabel: 'രാവിലെ',
    normalizedLabel: 'Morning',
    lang: 'Manglish',
  },
  {
    pattern: /ഉച്ചയ്ക്ക്/gu,
    english: 'afternoon',
    originalLabel: 'ഉച്ചയ്ക്ക്',
    normalizedLabel: 'Afternoon',
    lang: 'Manglish',
  },
  {
    pattern: /വൈകുന്നേരം/gu,
    english: 'evening',
    originalLabel: 'വൈകുന്നേരം',
    normalizedLabel: 'Evening',
    lang: 'Manglish',
  },
  {
    pattern: /രാത്രി/gu,
    english: 'tonight',
    originalLabel: 'രാത്രി',
    normalizedLabel: 'Tonight',
    lang: 'Manglish',
  },
  {
    pattern: /വീട്ടിലേക്ക്/gu,
    english: 'reach home',
    originalLabel: 'വീട്ടിലേക്ക്',
    normalizedLabel: 'Reach home',
    lang: 'Manglish',
  },
  {
    pattern: /(\d{1,2}(?::\d{2})?)\s*മണിക്ക്/gu,
    english: 'at $1',
    originalLabel: 'മണിക്ക്',
    normalizedLabel: 'At time',
    lang: 'Manglish',
  },
  {
    pattern: /പഠിക്കണം/gu,
    english: 'need to study',
    originalLabel: 'പഠിക്കണം',
    normalizedLabel: 'Study',
    lang: 'Manglish',
  },
  {
    pattern: /എഴുതണം/gu,
    english: 'need to write',
    originalLabel: 'എഴുതണം',
    normalizedLabel: 'Write',
    lang: 'Manglish',
  },
  {
    pattern: /ചെയ്യണം/gu,
    english: 'need to do',
    originalLabel: 'ചെയ്യണം',
    normalizedLabel: 'Task action',
    lang: 'Manglish',
  },
  {
    pattern: /\binnu\b/gi,
    english: 'today',
    originalLabel: 'innu',
    normalizedLabel: 'Today',
    lang: 'Manglish',
  },
  {
    pattern: /\braavile\b/gi,
    english: 'morning',
    originalLabel: 'raavile',
    normalizedLabel: 'Morning',
    lang: 'Manglish',
  },
  {
    pattern: /\bvaikunneram\b/gi,
    english: 'evening',
    originalLabel: 'vaikunneram',
    normalizedLabel: 'Evening',
    lang: 'Manglish',
  },
  {
    pattern: /\bveettilekku\b/gi,
    english: 'reach home',
    originalLabel: 'veettilekku',
    normalizedLabel: 'Reach home',
    lang: 'Manglish',
  },
  {
    pattern: /\bpadikkanam\b/gi,
    english: 'need to study',
    originalLabel: 'padikkanam',
    normalizedLabel: 'Study',
    lang: 'Manglish',
  },
  {
    pattern: /\bezhuthanam\b/gi,
    english: 'need to write',
    originalLabel: 'ezhuthanam',
    normalizedLabel: 'Write',
    lang: 'Manglish',
  },
  {
    pattern: /\bcheyyanam\b/gi,
    english: 'need to do',
    originalLabel: 'cheyyanam',
    normalizedLabel: 'Task action',
    lang: 'Manglish',
  },
  // Shared Kannada/Malayalam romanized "naale" (placed after Tamil/Telugu so naale tags appropriately)
  {
    pattern: /\bnaale\b/gi,
    english: 'tomorrow',
    originalLabel: 'naale',
    normalizedLabel: 'Tomorrow',
    lang: 'Kanglish',
  },
];

const CONVERSATIONAL_META_PATTERNS: RegExp[] = [
  /\b(?:testing|mic\s+test|audio\s+test|sound\s+check|check\s+(?:one|1)\s*(?:two|2))\b/i,
  /\b(?:can\s+you\s+hear|do\s+you\s+hear|are\s+you\s+listening|are\s+you\s+getting|what\s+i(?:'m|\s+am)\s+trying\s+to\s+say|do\s+you\s+understand|did\s+you\s+get\s+(?:that|it)|you\s+know\s+what\s+i\s+mean|is\s+this\s+working|how\s+are\s+you|what\s+are\s+you\s+doing|let\s+me\s+think|wait\s+a\s+sec|never\s*mind)\b/i,
  /\b(?:baat\s+kar\s*(?:lete|te|ni|na|ta|ti)|samajh\s+(?:mein|me)\s+aa(?:ti|ta|ya|raha|rahi)|sunai\s+de\s+raha|awaaz\s+aa\s+rahi|kuch\s+nahi|aise\s+hi|kya\s+bolun|em\s+ledu|vinipist[ou]nda)\b/i,
  /बात\s*कर\s*लेते|समझ\s*में\s*आती|सुनाई\s*दे\s*रहा|आवाज़\s*आ\s*रही|వినిపిస్తుందా|ఏం\s*లేదు/u,
];

const CONCRETE_TASK_NOUN_REGEX =
  /\b(?:assignment|assignments|homework|hw|lab|record|notes|slide|slides|chapter|chapters|unit|units|module|modules|syllabus|exam|exams|test|tests|quiz|quizzes|viva|project|projects|presentation|ppt|report|reports|paper|papers|essay|thesis|code|coding|program|programming|dsa|dbms|os|cn|ai|ml|math|maths|physics|chemistry|java|python|sql|react|lecture|lectures|class|classes|session|sessions|meeting|meetings|call|email|emails|mail|groceries|laundry|gym|workout|meds|medicine|bill|bills|rent|ticket|tickets|form|forms|resume|cv|interview|book|books|notebook|bag|bottle|charger|keys|lunch|dinner|breakfast|tuition|seminar|workshop|tutorial|sheet|sheets|problem|problems|question|questions|mock|revision|practice|timetable|schedule|work|milk|vegetables|fruits|parcel|package|printout|printouts|xerox|fee|fees|recharge|water|bread|eggs|coffee|tea|snack|snacks|stationery|stationary|pen|pens|hall\s+ticket|id\s+card|registration|hackathon|mentor|teacher|professor|friend|mom|dad|roommate|portal)\b/i;

const ACTION_SIGNAL_REGEX =
  /\b(?:study|revise|review|learn|practice|complete|finish|submit|hand\s+in|turn\s+in|write|read|prepare|prep|solve|code|coding|attend|bring|pack|buy|pick\s+up|drop(?:\s+off)?|call|text|check|fill(?:\s+out)?|register|email|send|upload|clean|wash|pay|book|make|work\s+on|remind|schedule|plan|watch|take|give|collect|return|need\s+to\s+study|need\s+to\s+write|need\s+to\s+prepare|need\s+to\s+do|have\s+to|need\s+to|want\s+to|must|got\s+to|should)\b/i;

const POINT_IN_TIME_ACTION_REGEX =
  /\b(?:submit|hand\s+in|turn\s+in|buy|pick\s+up|drop(?:\s+off)?|pay|send|call|text|check|fill(?:\s+out)?|register|bring|pack|upload|email|collect|return)\b/i;

const ON_THE_WAY_ERRAND_REGEX =
  /\b(?:while\s+(?:coming|going|returning)\s+home|on\s+(?:my|the)\s+way(?:\s+home)?)\b/i;

const SUSTAINED_EFFORT_VERB_REGEX =
  /\b(?:study|revise|review|learn|read|practice|solve|prepare|prep|code|coding|work\s+on)\b/i;

const SUSTAINED_CREATION_REGEX =
  /\b(?:complete|finish|write|do)\s+(?:my\s+|the\s+|a\s+)?(?:[\w\s]{0,20})?(?:record|lab\s+record|assignment|lab|project|notes|chapter|chapters|unit|syllabus|paper|report|essay|presentation|ppt|homework|dsa|dbms|os|cn)\b/i;

const SUSTAINED_SESSION_REGEX =
  /\b(?:class|classes|lecture|lectures|session|sessions|workshop|seminar|tutorial|exam|quiz)\b/i;

const CONVERSATIONAL_TRIGGER_FILLER_REGEX =
  /\b(?:i\s+)?(?:have\s+to|need\s+to|want\s+to|got\s+to)\s+(?:talk|say|tell|speak|ask|hear|listen|understand|explain|know|think|see|guess|suppose|wait|try|check\s+if|figure\s+out|go\s+(?:there|here|somewhere)|do\s+(?:something|anything|nothing))\b/i;

const STOP_AND_CHATTER_WORDS = new Set([
  'i', 'me', 'my', 'mine', 'you', 'your', 'yours', 'we', 'us', 'our', 'he', 'him', 'his',
  'she', 'her', 'they', 'them', 'their', 'it', 'its', 'this', 'that', 'these', 'those',
  'what', 'which', 'who', 'whom', 'whose', 'why', 'how', 'when', 'where',
  'there', 'here', 'something', 'anything', 'nothing', 'everything', 'someone', 'anyone',
  'thing', 'things', 'stuff', 'way', 'kind', 'sort', 'lot',
  'say', 'saying', 'said', 'tell', 'telling', 'told', 'talk', 'talking', 'talked',
  'speak', 'speaking', 'ask', 'asking', 'hear', 'hearing', 'listen', 'listening',
  'get', 'getting', 'got', 'trying', 'try', 'know', 'knowing', 'think', 'thinking',
  'understand', 'explain', 'feel', 'mean', 'meaning', 'seem', 'guess', 'suppose',
  'want', 'need', 'have', 'has', 'had', 'do', 'doing', 'did', 'done', 'make', 'making',
  'go', 'going', 'went', 'come', 'coming', 'came', 'be', 'am', 'is', 'are', 'was', 'were',
  'been', 'being', 'will', 'would', 'should', 'could', 'can', 'may', 'might', 'must',
  'just', 'really', 'very', 'actually', 'basically', 'literally', 'maybe', 'perhaps',
  'please', 'sorry', 'okay', 'ok', 'yeah', 'yes', 'no', 'nope', 'well', 'so', 'then',
  'now', 'only', 'also', 'too', 'about', 'with', 'for', 'from', 'into', 'onto', 'to',
  'of', 'in', 'on', 'at', 'by', 'and', 'or', 'but', 'if', 'because', 'while', 'the', 'a', 'an',
  'not', 'dont', "don't", 'didnt', "didn't", 'wont', "won't", 'cant', "can't",
  'baat', 'kar', 'lete', 'karte', 'samajh', 'mein', 'me', 'aati', 'aata', 'aaya',
  'kya', 'hai', 'hain', 'ho', 'raha', 'rahi', 'rahe', 'toh', 'aur', 'kuch', 'nahi',
  'aise', 'hi', 'bhai', 'yaar', 'bro', 'dude', 'mujhe', 'tumhe', 'tumse', 'aap', 'hum',
  'woh', 'yeh', 'ke', 'ki', 'ko', 'ka', 'se', 'par', 'bhi', 'matladali', 'cheppali',
  'em', 'ledu', 'ani', 'ante', 'ika', 'inka', 'sare', 'chala', 'ala', 'ila',
]);

function detectLowConfidence(raw: string): { isLow: boolean; confidence: number; reason?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { isLow: true, confidence: 0.1, reason: 'No speech detected in transcript.' };
  }

  const noiseTagMatches = trimmed.match(/\[[^\]]*(?:noisy|static|unclear|inaudible|muffled|garbled|background)[^\]]*\]/gi);
  const ellipsisMatches = trimmed.match(/\.{3,}/g);

  const cleanedForWords = trimmed
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\.{2,}/g, ' ')
    .replace(/[^\p{L}\p{N}\s:]/gu, ' ')
    .trim();

  const words = cleanedForWords.split(/\s+/).filter(Boolean);

  if (noiseTagMatches && noiseTagMatches.length > 0) {
    return {
      isLow: true,
      confidence: 0.28,
      reason: 'Background noise or unclear speech markers were detected in the audio capture.',
    };
  }

  if (ellipsisMatches && ellipsisMatches.length >= 2 && words.length <= 6) {
    return {
      isLow: true,
      confidence: 0.34,
      reason: 'Speech fragments appear broken up by pauses or corridor noise.',
    };
  }

  if (words.length < 2 || cleanedForWords.length < 5) {
    return {
      isLow: true,
      confidence: 0.25,
      reason: 'Transcript is too short or fragmented to schedule safely.',
    };
  }

  return { isLow: false, confidence: 0.94 };
}

function normalizeCodeSwitching(
  text: string,
  speechLang: VoiceLanguageCode = 'en-IN',
): {
  normalized: string;
  terms: NormalizedTerm[];
  mix: LanguageMix;
} {
  let working = text;
  const terms: NormalizedTerm[] = [];
  const langs = new Set<ConcreteMix>();

  // When user selected a specific regional language mic, tag pure language context if terms match
  for (const rule of CODE_SWITCH_TERMS) {
    const matched = working.match(rule.pattern);
    if (matched && matched.length > 0) {
      let lang = rule.lang;
      if (speechLang === 'ml-IN' && rule.originalLabel === 'naale') {
        lang = 'Manglish';
      }
      langs.add(lang);
      const exactSample = matched[0].trim();
      if (!terms.some((t) => t.original.toLowerCase() === exactSample.toLowerCase())) {
        terms.push({
          original: exactSample,
          normalized: rule.normalizedLabel,
        });
      }
      working = working.replace(rule.pattern, ` ${rule.english} `);
    }
  }

  // Handle standalone "repo" at the start of a clause when in clear schedule context
  if (
    /^(?:today\s+)?repo\b/i.test(working.trim()) &&
    /\b(?:morning|afternoon|evening|night|tonight|\d|at|by|submit|study|write|revise|prepare|need|lab|assignment|exam|quiz|notes|home)\b/i.test(
      working,
    )
  ) {
    langs.add('Tenglish');
    if (!terms.some((t) => t.original.toLowerCase() === 'repo')) {
      terms.push({ original: 'repo', normalized: 'Tomorrow' });
    }
    working = working.replace(/\brepo\b/gi, 'tomorrow');
  }

  working = working.replace(/\s+/g, ' ').trim();

  let mix: LanguageMix = 'English';
  if (langs.size > 1) mix = 'Multilingual';
  else if (langs.size === 1) mix = Array.from(langs)[0];

  return { normalized: working, terms, mix };
}

function hasTimeAnchor(normalizedText: string): boolean {
  return (
    /\b\d{1,2}(?::\d{2})\s*(?:a\.?m\.?|p\.?m\.?)?\b/i.test(normalizedText) ||
    /\b(?:at|by|around)\s+\d{1,2}\b/i.test(normalizedText) ||
    /\b\d{1,2}\s*(?:a\.?m\.?|p\.?m\.?|o'clock)\b/i.test(normalizedText) ||
    /\b(?:today|tonight|tomorrow|this\s+evening|this\s+morning|this\s+afternoon|morning|afternoon|evening|night)\b/i.test(
      normalizedText,
    ) ||
    /\bafter\s+(?:going|reaching|getting)\s+home\b/i.test(normalizedText) ||
    /(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h|घंटे|घंटा|घण्टे|घण्टा|ghante|ghanta|minutes?|mins?|m|मिनट|minute)(?=$|[^\p{L}])/iu.test(
      normalizedText,
    )
  );
}

function passesWholeTranscriptCoherenceGate(rawTranscript: string, normalizedWhole: string): boolean {
  // Reject explicit conversational meta-chatter, mic tests, and rhetorical checks
  for (const pattern of CONVERSATIONAL_META_PATTERNS) {
    if (pattern.test(rawTranscript) || pattern.test(normalizedWhole)) {
      return false;
    }
  }

  // Reject overly long, unfocused transcripts (> 14 words with no clear time anchor and no concrete task noun)
  const words = rawTranscript
    .replace(/[^\p{L}\p{N}\s:]/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length > 14 && !hasTimeAnchor(normalizedWhole) && !CONCRETE_TASK_NOUN_REGEX.test(normalizedWhole)) {
    return false;
  }

  return true;
}

function resolveHourAmPm(
  hourRaw: number,
  minuteRaw: number,
  meridiemRaw: string | undefined,
  context: { hasMorning: boolean; hasAfternoon: boolean; hasEveningOrNight: boolean; isReachHome: boolean },
): string {
  let hour = hourRaw;
  const minute = minuteRaw;

  if (meridiemRaw) {
    const mer = meridiemRaw.toLowerCase().replace(/\./g, '');
    if (mer === 'pm' && hour < 12) hour += 12;
    if (mer === 'am' && hour === 12) hour = 0;
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }

  if (hour >= 13 && hour <= 23) {
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }

  if (context.hasMorning) {
    if (hour === 12) hour = 0;
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }

  if (context.hasAfternoon) {
    if (hour >= 1 && hour <= 5) hour += 12;
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }

  if (context.hasEveningOrNight || context.isReachHome) {
    // Indian college student reaching home between 1:00 and 9:59 is PM
    if (hour >= 1 && hour <= 9) {
      hour += 12;
    } else if (hour === 10 || hour === 11) {
      if (context.hasEveningOrNight) hour += 12;
    }
    return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  }

  // General heuristic for student tasks without AM/PM: 1-7 PM, 8-11 AM
  if (hour >= 1 && hour <= 7) {
    hour += 12;
  }
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function extractRoutineOverride(
  normalizedClause: string,
  currentAnchors: RoutineAnchors,
): RoutineOverride | null {
  if (
    ON_THE_WAY_ERRAND_REGEX.test(normalizedClause) ||
    /\bafter\s+(?:going|reaching|getting)\s+home\b|\bwhen\s+i\s+(?:reach|get)\s+home\b/i.test(normalizedClause)
  ) {
    return null;
  }

  const isFollowedByDurationUnit = (text: string, endIndex: number): boolean => {
    const trailing = text.slice(endIndex, endIndex + 16);
    return /^\s*(?:hours?|hrs?|hr|h|घंटे|घंटा|घण्टे|घण्टा|ghante|ghanta|minutes?|mins?|min|m|मिनट|minute)(?=$|[^\p{L}])/iu.test(
      trailing,
    );
  };

  // Support both SVO ("reach home by 2:30") and SOV ("at 6 reach home" / "5 pm home")
  const svoRegex =
    /\b(?:reach(?:ing)?\s+home|get(?:ting)?\s+home|come\s+home|back\s+home|home)\s+(?:by|at|around)?\s*(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?\b/i;
  const sovRegex =
    /\b(?:by|at|around)?\s*(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?\s+(?:to\s+)?(?:reach(?:ing)?\s+home|get(?:ting)?\s+home|come\s+home|back\s+home)\b/i;

  const sovMatch = sovRegex.exec(normalizedClause);
  const svoMatch = svoRegex.exec(normalizedClause);
  let match: RegExpExecArray | null = null;

  if (sovMatch && !isFollowedByDurationUnit(normalizedClause, sovMatch.index + sovMatch[0].length)) {
    match = sovMatch;
  } else if (svoMatch && !isFollowedByDurationUnit(normalizedClause, svoMatch.index + svoMatch[0].length)) {
    match = svoMatch;
  }

  if (!match) {
    // Support Hindi/Hinglish home-arrival phrasing with particles in between, e.g. "आज मैं घर को 3:00 बजे जाऊंगा"
    const hasHomeToken = /(?:घर|\bghar\b|\bhome\b)/iu.test(normalizedClause);
    const hasArrivalVerb =
      /(?:जाऊं?ग[ाी]|जाउंग[ाी]|आऊं?ग[ाी]|आउंग[ाी]|पहुंचूं?ग[ाी]|पहुँचूं?ग[ाी]|\breach\b|\bjaung[ai]\b|\bpahunchung[ai]\b|\baaung[ai]\b)/iu.test(
        normalizedClause,
      );
    if (hasHomeToken && hasArrivalVerb) {
      const timeRegex = /(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?|o'clock|बजे|\bbaje\b)?/giu;
      let candidate: RegExpExecArray | null;
      while ((candidate = timeRegex.exec(normalizedClause)) !== null) {
        if (isFollowedByDurationUnit(normalizedClause, candidate.index + candidate[0].length)) {
          continue;
        }
        match = candidate;
        break;
      }
    }
  }

  if (!match) return null;

  const hour = Number(match[1]);
  const minute = match[2] ? Number(match[2]) : 0;
  if (hour > 23 || minute > 59) return null;

  const merRaw = match[3] && /(?:am|pm)/i.test(match[3].replace(/\./g, '')) ? match[3] : undefined;
  const newTime = resolveHourAmPm(hour, minute, merRaw, {
    hasMorning: /\bmorning\b/i.test(normalizedClause),
    hasAfternoon: /\bafternoon\b/i.test(normalizedClause),
    hasEveningOrNight: /\b(?:evening|night|tonight)\b/i.test(normalizedClause),
    isReachHome: true,
  });

  if (newTime === currentAnchors.reachHome) return null;

  return {
    anchorKey: 'reachHome',
    label: 'Reach home',
    previousTime: currentAnchors.reachHome,
    newTime,
    reason: `Detected "${match[0].trim()}"`,
  };
}

function extractDurationMinutes(clause: string): number | null {
  const hrMinMatch =
    /(?:^|[^\p{L}\p{N}])(?:for\s+)?(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|hr|h|घंटे|घंटा|घण्टे|घण्टा|ghante|ghanta)(?=$|[^\p{L}])(?:\s*(?:and|aur|और)?\s*(\d+)\s*(?:minutes?|mins?|min|m|मिनट|minute)(?=$|[^\p{L}]))?/iu.exec(
      clause,
    );
  if (hrMinMatch) {
    const hrs = Number(hrMinMatch[1]);
    const mins = hrMinMatch[2] ? Number(hrMinMatch[2]) : 0;
    return Math.round(hrs * 60 + mins);
  }

  const minMatch =
    /(?:^|[^\p{L}\p{N}])(?:for\s+)?(\d+)\s*(?:minutes?|mins?|min|m|मिनट|minute)(?=$|[^\p{L}])/iu.exec(
      clause,
    );
  if (minMatch) {
    return Number(minMatch[1]);
  }
  return null;
}

function extractExplicitTime(clause: string): {
  scheduledTime: string | null;
  timeStatus: 'resolved' | 'ambiguous';
  vagueLabel: string | null;
  quickPickTimes: string[];
} {
  const hasMorning = /\b(?:morning)\b/i.test(clause);
  const hasAfternoon = /\b(?:afternoon)\b/i.test(clause);
  const hasTonight = /\b(?:tonight|today\s+night)\b/i.test(clause);
  const hasEvening = /\b(?:evening|this\s+evening)\b/i.test(clause);
  const hasEveningOrNight = hasTonight || hasEvening || /\bnight\b/i.test(clause);

  // Match explicit clock times like "at 9", "morning 9", "9:30 pm", "at 18:00", "9 o'clock"
  const explicitPatterns = [
    /\b(?:at|by|around)\s+(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?|o'clock)?\b/i,
    /\b(\d{1,2}):(\d{2})\s*(a\.?m\.?|p\.?m\.?)?\b/i,
    /\b(\d{1,2})\s*(a\.?m\.?|p\.?m\.?|o'clock)\b/i,
    /\b(?:morning|afternoon|evening|night|tonight)\s+(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?\b/i,
  ];

  for (const regex of explicitPatterns) {
    const m = regex.exec(clause);
    if (m) {
      const hour = Number(m[1]);
      // Avoid confusing "1 hour" or "2 hours" with a clock time
      const afterIndex = m.index + m[0].length;
      const trailing = clause.slice(afterIndex, afterIndex + 10);
      if (/^\s*(?:hours?|hrs?|hr|घंटे|घंटा|घण्टे|घण्टा|ghante|ghanta|minutes?|mins?|min|मिनट|minute)(?=$|[^\p{L}])/iu.test(trailing)) {
        continue;
      }
      const minute = m[2] && /^\d+$/.test(m[2]) ? Number(m[2]) : 0;
      const mer =
        m[3] && /(?:am|pm)/i.test(m[3].replace(/\./g, ''))
          ? m[3]
          : m[2] && /(?:am|pm)/i.test(m[2].replace(/\./g, ''))
            ? m[2]
            : undefined;
      if (hour <= 23 && minute <= 59) {
        const resolved = resolveHourAmPm(hour, minute, mer, {
          hasMorning,
          hasAfternoon,
          hasEveningOrNight,
          isReachHome: false,
        });
        return {
          scheduledTime: resolved,
          timeStatus: 'resolved',
          vagueLabel: null,
          quickPickTimes: [],
        };
      }
    }
  }

  if (hasTonight || /\bnight\b/i.test(clause)) {
    return {
      scheduledTime: null,
      timeStatus: 'ambiguous',
      vagueLabel: 'Tonight',
      quickPickTimes: TONIGHT_QUICK_PICKS,
    };
  }

  if (hasEvening) {
    return {
      scheduledTime: null,
      timeStatus: 'ambiguous',
      vagueLabel: 'This evening',
      quickPickTimes: EVENING_QUICK_PICKS,
    };
  }

  if (hasAfternoon) {
    return {
      scheduledTime: null,
      timeStatus: 'ambiguous',
      vagueLabel: 'This afternoon',
      quickPickTimes: AFTERNOON_QUICK_PICKS,
    };
  }

  if (/\blater\b/i.test(clause)) {
    return {
      scheduledTime: null,
      timeStatus: 'ambiguous',
      vagueLabel: 'Later today',
      quickPickTimes: TONIGHT_QUICK_PICKS,
    };
  }

  return {
    scheduledTime: null,
    timeStatus: 'resolved',
    vagueLabel: null,
    quickPickTimes: [],
  };
}

function splitIntoClauses(rawTranscript: string): string[] {
  // Split on sentence boundaries and comma/conjunction boundaries while keeping
  // "study for 2 hours and complete my DBMS assignment" together as one linked study clause.
  const sentences = rawTranscript
    .split(/(?<=[.!?।])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const clauses: string[] = [];
  for (const sentence of sentences) {
    // Split unpunctuated SOV reach-home override ("5 pm ki intiki 6 pm ki DSA...") and Hindi sequence connectors
    const boundaryNormalized = sentence
      .replace(
        /(\d{1,2}(?::\d{2})?(?:\s*(?:a\.?m\.?|p\.?m\.?))?\s*-?\s*(?:gantalaki|gantaki|ki|lopu)\s+(?:intiki|in\s+tiki)(?:\s+(?:vastanu|vasthanu|veltanu|reach(?:\s+avutanu)?))?)\s+(?=\S)/gi,
        '$1, ',
      )
      .replace(
        /(\d{1,2}(?::\d{2})?(?:\s*(?:a\.?m\.?|p\.?m\.?))?\s*(?:గంటలకు|గంటకు|కి|కు|లోపు|లోపల)\s+ఇంటికి(?:\s*(?:వస్తాను|వెళ్తాను|చేరుకుంటాను))?)\s+(?=\S)/giu,
        '$1, ',
      )
      // Split BEFORE Hindi/Hinglish sequence connectors when preceded by another clause
      .replace(
        /\s+(?=(?:(?:घर|ghar)\s*(?:को|ko)?\s*)?(?:जाने|पहुंचने|पहुँचने|आने)\s+के\s+बाद|(?:(?:ghar)\s*(?:ko)?\s*)?(?:jaane|jane|pahunchne|aane)\s+ke\s+baad)/giu,
        ', ',
      )
      .replace(/\s+(?=उसके\s+बाद|\buske\s+baad\b|फिर|\bphir\b)/giu, ', ')
      .replace(
        /(?<=(?:जाऊं?ग[ाी]|जाउंग[ाी]|आऊं?ग[ाी]|आउंग[ाी]|पहुंचूं?ग[ाी]|पहुँचूं?ग[ाी]|jaung[ai]|pahunchung[ai]|aaung[ai]))\s+(?=(?:के\s+बाद|बाद\s+में|\bke\s+baad\b|\bbaad\b|और|\baur\b))/giu,
        ', ',
      );

    const parts = boundaryNormalized
      .split(
        /\s*,\s*(?:and\s+|aur\s+|और\s+)?|\s+;\s+|\s+(?:and|aur|और)\s+(?=(?:tomorrow|today|tonight|repu|repo|raypu|ivala|eeroju|aaj|kal|రేపు|ఈరోజు|आज|कल|सुबह|दोपहर|शाम|रात|घर|उसके\s+बाद|फिर|naale|naalai|after\s+going\s+home|after\s+reaching|tarvata|తర్వాత|remind\s+me|uske\s+baad|ghar|phir|\d)(?=$|[^\p{L}]))/giu,
      )
      .map((p) => p.replace(/[.!?।]+$/g, '').trim())
      .filter(Boolean);

    for (const part of parts) {
      clauses.push(part);
    }
  }

  return clauses;
}

function stripToCandidateTitle(normalizedClause: string, kind: TaskKind): string {
  let title = normalizedClause;

  // Handle "Tomorrow I have to bring a lab record so remind me tonight"
  if (kind === 'reminder') {
    const remindSplit = title.split(/\bso\s+remind\s+me\b|\bremind\s+me\b/i);
    const beforeRemind = remindSplit[0]?.trim() ?? '';
    const afterRemindRaw = remindSplit.slice(1).join(' ').trim();
    const afterRemindCleaned = afterRemindRaw
      .replace(/^(?:tonight|this\s+evening|this\s+afternoon|tomorrow|today|later)\b/i, '')
      .trim()
      .replace(/^(?:to|about)\b/i, '')
      .trim();

    if (afterRemindCleaned.length > 3) {
      title = afterRemindCleaned;
    } else if (beforeRemind.length > 3) {
      title = beforeRemind;
    }
  }

  // Handle "After going home I have to study for 2 hours and complete my DBMS assignment"
  const studyAndTaskMatch =
    /\bstudy\s+(?:for\s+\d+(?:\.\d+)?\s*(?:hours?|hrs?|minutes?|mins?)\s+)?and\s+(?:complete|finish|do|work\s+on)\s+(?:my\s+)?(.+)/i.exec(
      title,
    );
  if (studyAndTaskMatch && studyAndTaskMatch[1]) {
    const subject = studyAndTaskMatch[1].trim();
    const formattedSubject = subject.charAt(0).toUpperCase() + subject.slice(1);
    return `Study & complete ${formattedSubject}`;
  }

  // Strip common filler/time lead-ins to yield crisp academic task titles
  title = title
    .replace(/\bafter\s+(?:going|reaching|getting)\s+home\b/gi, '')
    .replace(/\b(?:reach(?:ing)?\s+home|get(?:ting)?\s+home|come\s+home|back\s+home)\b/gi, '')
    .replace(/^after\b/gi, '')
    .replace(
      /\b(?:today|tonight|tomorrow|this\s+evening|this\s+morning|this\s+afternoon|morning|afternoon|evening|night)\b/gi,
      '',
    )
    .replace(/\b(?:at|by|around)\s+\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?|o'clock)?\b/gi, '')
    .replace(/\b\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?|o'clock)\b/gi, '')
    .replace(
      /(?:^|[^\p{L}\p{N}])(?:for\s+)?\d+(?:\.\d+)?\s*(?:hours?|hrs?|hr|h|घंटे|घंटा|घण्टे|घण्टा|ghante|ghanta|minutes?|mins?|min|m|मिनट|minute)(?=$|[^\p{L}])/giu,
      ' ',
    )
    .replace(/\b(?:so\s+)?remind\s+me(?:\s+to)?\b/gi, '')
    .replace(/\bneed\s+to\s+do\b/gi, '')
    .replace(/\bneed\s+to\s+(study|write|prepare)\b/gi, '$1')
    .replace(/\b(?:i\s+)?(?:have\s+to|need\s+to|want\s+to|must|got\s+to|will|should)\b/gi, '')
    .replace(/\b(?:my|a|an)\b(?=\s+(?:lab\s+record|record\s+book))/gi, '')
    .replace(
      /(?:^|\s)(?:के\s+लिए|के\s+बाद|के|की|का|को|पर|में|से|तक|मैं|मुझे|हम|मेरा|मेरी|मेरे|हूँ|हूं|है|हैं)(?=\s|$)/gu,
      ' ',
    )
    .replace(/\b(?:ke\s+liye|ka|ki|ko|par|mein|main|mujhe|tak)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[,.\s-]+|[,.\s-]+$/g, '')
    .trim();

  // Reorder trailing action verbs like "OS assignment submit" -> "Submit OS assignment"
  const trailingVerbMatch =
    /^(.+?)\s+(submit|hand\s+in|turn\s+in|pick\s+up|drop\s+off|fill\s+out|complete|finish|revise|review|practice|study|prepare|write|pack|bring|buy|pay|send|call|check|register)$/i.exec(
      title,
    );
  if (trailingVerbMatch) {
    const obj = trailingVerbMatch[1].trim();
    const verb = trailingVerbMatch[2].trim();
    title = `${verb.charAt(0).toUpperCase()}${verb.slice(1).toLowerCase()} ${obj}`;
  }

  return title;
}

function cleanTaskTitle(normalizedClause: string, kind: TaskKind): string {
  const title = stripToCandidateTitle(normalizedClause, kind);
  if (!title) {
    return kind === 'study' ? 'Study session' : kind === 'reminder' ? 'Reminder' : 'Academic task';
  }
  return title.charAt(0).toUpperCase() + title.slice(1);
}

function isCoherentTaskClause(rawClause: string, normalizedClause: string, kind: TaskKind): boolean {
  const trimmedRaw = rawClause.trim();
  const lower = normalizedClause.toLowerCase();

  // Reject meta-chatter or conversational questions without explicit schedule noun
  for (const pattern of CONVERSATIONAL_META_PATTERNS) {
    if (pattern.test(trimmedRaw) || pattern.test(normalizedClause)) {
      return false;
    }
  }

  if (
    (/\?$/.test(trimmedRaw) ||
      /^(?:are\s+you|can\s+you|do\s+you|did\s+you|what\s+am\s+i|what\s+should|why\s+|how\s+do|who\s+is|kya\s+(?:tum|aap))\b/i.test(
        lower,
      )) &&
    !CONCRETE_TASK_NOUN_REGEX.test(lower)
  ) {
    return false;
  }

  // Reject conversational filler triggers like "I have to talk to you" or "I have to tell you something"
  if (CONVERSATIONAL_TRIGGER_FILLER_REGEX.test(lower) && !CONCRETE_TASK_NOUN_REGEX.test(lower)) {
    return false;
  }

  const hasConcreteNoun = CONCRETE_TASK_NOUN_REGEX.test(lower);
  const hasActionSignal = ACTION_SIGNAL_REGEX.test(lower);
  const hasDurationOrTime = hasTimeAnchor(lower);

  // Must have either a valid action signal OR a concrete academic/task noun paired with time/duration
  if (!hasActionSignal && !(hasConcreteNoun && hasDurationOrTime)) {
    return false;
  }

  // Inspect stripped candidate title before fallback
  const candidate = stripToCandidateTitle(normalizedClause, kind);
  const candidateTokens = candidate
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);

  // Allow pure study session with explicit time/duration (e.g. "After going home study for 1.5 hours")
  const meaningfulTokens = candidateTokens.filter(
    (tok) => tok.length >= 2 && !STOP_AND_CHATTER_WORDS.has(tok),
  );

  if (meaningfulTokens.length === 0) {
    return false;
  }

  // If the only remaining "meaningful" token is a bare verb like "study" or "revise" with NO object,
  // allow ONLY if there is an explicit duration or time anchor (like "study for 1.5 hours").
  const BARE_ACTION_VERBS = new Set([
    'study',
    'revise',
    'review',
    'learn',
    'practice',
    'solve',
    'prepare',
    'write',
    'read',
    'submit',
    'complete',
    'finish',
    'pack',
    'bring',
    'buy',
    'pick',
    'drop',
    'pay',
    'send',
    'call',
    'text',
    'check',
    'fill',
    'register',
  ]);
  if (
    meaningfulTokens.length === 1 &&
    BARE_ACTION_VERBS.has(meaningfulTokens[0]) &&
    !hasDurationOrTime
  ) {
    return false;
  }

  return true;
}

export function parseVoiceTranscript(
  rawTranscript: string,
  anchors: RoutineAnchors = DEFAULT_ANCHORS,
  speechLang: VoiceLanguageCode = 'en-IN',
): ParseVoiceResponse {
  const confidenceCheck = detectLowConfidence(rawTranscript);
  if (confidenceCheck.isLow) {
    return {
      status: 'low_confidence',
      confidence: confidenceCheck.confidence,
      rawTranscript,
      normalizedPreview: rawTranscript.trim(),
      warningTitle: 'Background noise detected — audio confidence low',
      warningDetail:
        confidenceCheck.reason ??
        'Audio confidence is too low to auto-schedule. Edit the transcript or tap the microphone to retry.',
      routineOverride: null,
      activeReachHome: anchors.reachHome,
      tasks: [],
      proposedBlocks: [],
    };
  }

  const wholeNorm = normalizeCodeSwitching(rawTranscript, speechLang);
  if (!passesWholeTranscriptCoherenceGate(rawTranscript, wholeNorm.normalized)) {
    return {
      status: 'low_confidence',
      confidence: 0.22,
      rawTranscript,
      normalizedPreview: wholeNorm.normalized || rawTranscript.trim(),
      warningTitle: CHATTER_WARNING_MESSAGE,
      warningDetail:
        'Conversational chatter, mic tests, or unfocused speech was skipped so no junk tasks are created.',
      routineOverride: null,
      activeReachHome: anchors.reachHome,
      tasks: [],
      proposedBlocks: [],
    };
  }

  const clauses = splitIntoClauses(rawTranscript);
  let routineOverride: RoutineOverride | null = null;
  let activeReachHome = anchors.reachHome;

  // Pass 1: Detect dynamic routine override first so subsequent "after going home" / "tarvata" clauses use updated time
  const normalizedClauses = clauses.map((originalClause) => {
    const norm = normalizeCodeSwitching(originalClause, speechLang);
    const override = extractRoutineOverride(norm.normalized, {
      ...anchors,
      reachHome: activeReachHome,
    });
    if (override) {
      routineOverride = override;
      activeReachHome = override.newTime;
    }
    const hasTaskWords =
      /\b(?:study|assignment|record|submit|hand\s+in|turn\s+in|buy|pick\s+up|drop|pay|send|call|text|check|fill|register|practice|remind|read|write|exam|quiz|revise|review|learn|solve|notes|slides|lab|project|homework|coding|dsa|class)\b/i.test(
        norm.normalized,
      );
    return {
      originalClause,
      norm,
      hasOverride: Boolean(override),
      isPureOverride: Boolean(override) && !hasTaskWords,
    };
  });

  const tasks: ParsedTask[] = [];
  const proposedBlocks: ProposedBlock[] = [];
  const normalizedPreviewParts: string[] = [];

  normalizedClauses.forEach(({ originalClause, norm, hasOverride, isPureOverride }, idx) => {
    normalizedPreviewParts.push(norm.normalized);
    if (isPureOverride) return;

    const lower = norm.normalized.toLowerCase();
    const isReminder = /\bremind(?:\s+me)?\b/i.test(lower);

    const priorClauseHadOverride = normalizedClauses.slice(0, idx).some((c) => c.hasOverride);
    const startsWithRelativeAfter =
      priorClauseHadOverride &&
      /^(?:and\s+|then\s+)?after\b/i.test(lower) &&
      !/\bafter\s+(?:\d{1,2}:\d{2}|\d{1,2}\s*(?:a\.?m\.?|p\.?m\.?|o'clock))\b/i.test(lower);

    const isAfterHome =
      /\bafter\s+(?:going|reaching|getting)\s+home\b|\bwhen\s+i\s+(?:reach|get)\s+home\b/i.test(lower) ||
      startsWithRelativeAfter;

    const durationMinutes = extractDurationMinutes(lower);
    const hasExplicitDuration = durationMinutes !== null;
    const hasPointAction =
      isReminder ||
      POINT_IN_TIME_ACTION_REGEX.test(lower) ||
      ON_THE_WAY_ERRAND_REGEX.test(lower);
    const hasSustainedWork =
      SUSTAINED_EFFORT_VERB_REGEX.test(lower) ||
      SUSTAINED_CREATION_REGEX.test(lower) ||
      (!hasPointAction && SUSTAINED_SESSION_REGEX.test(lower));

    const isStudy =
      !isReminder &&
      (hasExplicitDuration ||
        SUSTAINED_EFFORT_VERB_REGEX.test(lower) ||
        (hasSustainedWork && !hasPointAction));

    const kind: TaskKind = isReminder ? 'reminder' : isStudy ? 'study' : 'task';

    // Pre-task Intent & Coherence Gate: ignore conversational/junk clauses
    if (!hasOverride && !isCoherentTaskClause(originalClause, norm.normalized, kind)) {
      return;
    }

    // Determine dayScope carefully:
    let dayScope: DayScope = 'today';
    if (/\btonight\b|\bthis\s+evening\b/i.test(lower)) {
      dayScope = 'tonight';
    } else if (/\btomorrow\b/i.test(lower)) {
      dayScope = 'tomorrow';
    }

    let scheduledTime: string | null = null;
    let timeStatus: 'resolved' | 'ambiguous' = 'resolved';
    let vagueLabel: string | null = null;
    let quickPickTimes: string[] = [];
    let calculationNote: string | null = null;

    if (isAfterHome) {
      const startMins = timeToMinutes(activeReachHome) + anchors.freshenUpMinutes;
      scheduledTime = minutesToTime(startMins);
      timeStatus = 'resolved';
      dayScope = 'today';
      calculationNote = `Reach home (${formatTime12h(activeReachHome)}) + ${anchors.freshenUpMinutes}m freshen-up = ${formatTime12h(scheduledTime)}`;
    } else {
      const timeInfo = extractExplicitTime(norm.normalized);
      scheduledTime = timeInfo.scheduledTime;
      timeStatus = timeInfo.timeStatus;
      vagueLabel = timeInfo.vagueLabel;
      quickPickTimes = timeInfo.quickPickTimes;
    }

    let title = cleanTaskTitle(norm.normalized, kind);
    if (isReminder && /\btomorrow\b/i.test(lower) && !/\btomorrow\b/i.test(title)) {
      title = `${title} (for tomorrow)`;
    }

    const resolvedDuration = hasExplicitDuration
      ? durationMinutes
      : kind === 'study'
        ? 60
        : null;
    const isPointInTime = resolvedDuration === null;

    // Only create timeline entries for today/tonight items that are either duration blocks or have a time/ambiguous slot
    const createsTimelineBlock =
      dayScope !== 'tomorrow' &&
      (isAfterHome || kind === 'study' || isReminder || scheduledTime !== null || timeStatus === 'ambiguous');

    const taskId = makeId('task', idx, originalClause);
    const task: ParsedTask = {
      id: taskId,
      title,
      kind,
      dayScope,
      scheduledTime,
      durationMinutes: resolvedDuration,
      timeStatus,
      vagueLabel,
      quickPickTimes,
      originalSnippet: originalClause,
      detectedLanguageMix: norm.mix,
      normalizedTerms: norm.terms,
      calculationNote,
      createsTimelineBlock,
    };
    tasks.push(task);

    if (createsTimelineBlock) {
      const fallbackStart = scheduledTime ?? (quickPickTimes[1] ?? '21:00');
      const endTime =
        resolvedDuration === null
          ? fallbackStart
          : minutesToTime(timeToMinutes(fallbackStart) + resolvedDuration);
      proposedBlocks.push({
        id: makeId('block', idx, originalClause),
        linkedTaskId: taskId,
        title,
        type: kind === 'reminder' ? 'reminder' : kind === 'study' ? 'study' : 'task',
        startTime: fallbackStart,
        endTime,
        dayScope,
        timeStatus,
        isPointInTime,
        calculationNote,
      });
    }
  });

  // If zero valid tasks AND zero routine overrides survived the Coherence Gate, reject cleanly
  if (tasks.length === 0 && !routineOverride) {
    return {
      status: 'low_confidence',
      confidence: 0.2,
      rawTranscript,
      normalizedPreview: normalizedPreviewParts.join('. ') || rawTranscript.trim(),
      warningTitle: CHATTER_WARNING_MESSAGE,
      warningDetail:
        'Conversational chatter or unfocused speech was skipped so no junk tasks are created.',
      routineOverride: null,
      activeReachHome: anchors.reachHome,
      tasks: [],
      proposedBlocks: [],
    };
  }

  return {
    status: 'ok',
    confidence: confidenceCheck.confidence,
    rawTranscript,
    normalizedPreview: normalizedPreviewParts.join('. '),
    routineOverride,
    activeReachHome,
    tasks,
    proposedBlocks,
  };
}
