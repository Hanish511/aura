export interface RoutineAnchors {
  wake: string; // HH:mm 24h e.g. "07:00"
  college: string; // HH:mm 24h e.g. "09:00"
  reachHome: string; // HH:mm 24h e.g. "16:30"
  freshenUpMinutes: number; // e.g. 30
  sleep: string; // HH:mm 24h e.g. "23:00"
}

export type TaskFilter = 'all' | 'pending' | 'completed';

export type DayScope = 'today' | 'tonight' | 'tomorrow';

export type TaskKind = 'task' | 'study' | 'reminder';

export type TimeResolutionStatus = 'resolved' | 'ambiguous';

export type VoiceLanguageCode = 'en-IN' | 'te-IN' | 'hi-IN' | 'ta-IN' | 'kn-IN' | 'ml-IN';

export type LanguageMix =
  | 'English'
  | 'Tenglish'
  | 'Hinglish'
  | 'Tanglish'
  | 'Kanglish'
  | 'Manglish'
  | 'Multilingual';

export interface NormalizedTerm {
  original: string;
  normalized: string;
}

export interface ParsedTask {
  id: string;
  title: string;
  kind: TaskKind;
  dayScope: DayScope;
  scheduledTime: string | null; // HH:mm 24h
  durationMinutes: number | null;
  timeStatus: TimeResolutionStatus;
  vagueLabel: string | null; // e.g. "Tonight"
  quickPickTimes: string[]; // HH:mm 24h options
  originalSnippet: string;
  detectedLanguageMix: LanguageMix;
  normalizedTerms: NormalizedTerm[];
  calculationNote: string | null;
  createsTimelineBlock: boolean;
}

export interface ProposedBlock {
  id: string;
  linkedTaskId: string;
  title: string;
  type: 'study' | 'reminder' | 'task';
  startTime: string; // HH:mm 24h
  endTime: string; // HH:mm 24h
  dayScope: DayScope;
  timeStatus: TimeResolutionStatus;
  isPointInTime?: boolean;
  calculationNote: string | null;
}

export interface RoutineOverride {
  anchorKey: 'reachHome';
  label: string;
  previousTime: string; // HH:mm
  newTime: string; // HH:mm
  reason: string;
}

export interface ParseVoiceResponse {
  status: 'ok' | 'low_confidence';
  confidence: number; // 0 to 1
  rawTranscript: string;
  normalizedPreview: string;
  warningTitle?: string;
  warningDetail?: string;
  routineOverride: RoutineOverride | null;
  activeReachHome: string;
  tasks: ParsedTask[];
  proposedBlocks: ProposedBlock[];
}

export interface TodoItem {
  id: string;
  title: string;
  kind: TaskKind;
  dayScope: DayScope;
  scheduledTime: string | null;
  durationMinutes: number | null;
  completed: boolean;
  originalSnippet: string;
  detectedLanguageMix: LanguageMix;
  createdAt: string;
}

export interface ScheduleBlock {
  id: string;
  linkedTodoId?: string;
  title: string;
  type: 'study' | 'reminder' | 'task';
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  dayScope: DayScope;
  isPointInTime?: boolean;
  note?: string | null;
}

export interface AppStatePayload {
  anchors: RoutineAnchors;
  todos: TodoItem[];
  blocks: ScheduleBlock[];
}

export interface CommitSchedulePayload {
  routineOverride?: RoutineOverride | null;
  tasks: ParsedTask[];
  blocks: ProposedBlock[];
}
