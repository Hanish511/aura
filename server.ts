import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_ANCHORS,
  parseVoiceTranscript,
} from './src/parser/voiceParser.ts';
import type {
  AppStatePayload,
  CommitSchedulePayload,
  RoutineAnchors,
  ScheduleBlock,
  TodoItem,
  VoiceLanguageCode,
} from './src/types/aura.ts';

const VALID_VOICE_LANGS = new Set<VoiceLanguageCode>([
  'en-IN',
  'te-IN',
  'hi-IN',
  'ta-IN',
  'kn-IN',
  'ml-IN',
]);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.resolve(DATA_DIR, 'aura-state.json');

const HHMM_REGEX = /^([01]?\d|2[0-3]):[0-5]\d$/;

function normalizeHHMM(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (!HHMM_REGEX.test(trimmed)) return fallback;
  const [h, m] = trimmed.split(':');
  return `${h.padStart(2, '0')}:${m}`;
}

function createInitialState(): AppStatePayload {
  return {
    anchors: { ...DEFAULT_ANCHORS },
    todos: [
      {
        id: 'seed-todo-1',
        title: 'Attend morning OS lab session',
        kind: 'task',
        dayScope: 'today',
        scheduledTime: '09:00',
        durationMinutes: 90,
        completed: true,
        originalSnippet: 'Morning OS lab at 9 AM',
        detectedLanguageMix: 'English',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'seed-todo-2',
        title: 'Review Computer Networks Unit 3 slides',
        kind: 'study',
        dayScope: 'today',
        scheduledTime: '17:30',
        durationMinutes: 45,
        completed: false,
        originalSnippet: 'Revise CN Unit 3 slides in the evening',
        detectedLanguageMix: 'English',
        createdAt: new Date().toISOString(),
      },
    ],
    blocks: [
      {
        id: 'seed-block-1',
        linkedTodoId: 'seed-todo-2',
        title: 'Review Computer Networks Unit 3 slides',
        type: 'study',
        startTime: '17:30',
        endTime: '18:15',
        dayScope: 'today',
        note: 'Evening revision block',
      },
    ],
  };
}

function loadState(): AppStatePayload {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<AppStatePayload>;
      if (parsed && parsed.anchors && Array.isArray(parsed.todos) && Array.isArray(parsed.blocks)) {
        return {
          anchors: {
            wake: normalizeHHMM(parsed.anchors.wake, DEFAULT_ANCHORS.wake),
            college: normalizeHHMM(parsed.anchors.college, DEFAULT_ANCHORS.college),
            reachHome: normalizeHHMM(parsed.anchors.reachHome, DEFAULT_ANCHORS.reachHome),
            freshenUpMinutes:
              typeof parsed.anchors.freshenUpMinutes === 'number' &&
              parsed.anchors.freshenUpMinutes >= 0 &&
              parsed.anchors.freshenUpMinutes <= 180
                ? parsed.anchors.freshenUpMinutes
                : DEFAULT_ANCHORS.freshenUpMinutes,
            sleep: normalizeHHMM(parsed.anchors.sleep, DEFAULT_ANCHORS.sleep),
          },
          todos: parsed.todos,
          blocks: parsed.blocks,
        };
      }
    }
  } catch {
    // Fall back to clean seed state if local store is unreadable
  }
  return createInitialState();
}

function saveState(state: AppStatePayload): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(state, null, 2), 'utf-8');
  } catch {
    // Continue gracefully with in-memory state if filesystem is read-only
  }
}

let appState: AppStatePayload = loadState();

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/state', (_req, res) => {
    res.json(appState);
  });

  app.post('/api/parse-voice', (req, res) => {
    const body = req.body as
      | { transcript?: unknown; anchors?: Partial<RoutineAnchors>; language?: unknown }
      | undefined;
    if (!body || typeof body.transcript !== 'string') {
      res.status(400).json({ error: 'transcript string is required' });
      return;
    }

    const transcript = body.transcript.slice(0, 2000);
    const speechLang: VoiceLanguageCode =
      typeof body.language === 'string' && VALID_VOICE_LANGS.has(body.language as VoiceLanguageCode)
        ? (body.language as VoiceLanguageCode)
        : 'en-IN';

    const activeAnchors: RoutineAnchors = body.anchors
      ? {
          wake: normalizeHHMM(body.anchors.wake, appState.anchors.wake),
          college: normalizeHHMM(body.anchors.college, appState.anchors.college),
          reachHome: normalizeHHMM(body.anchors.reachHome, appState.anchors.reachHome),
          freshenUpMinutes:
            typeof body.anchors.freshenUpMinutes === 'number' &&
            body.anchors.freshenUpMinutes >= 0 &&
            body.anchors.freshenUpMinutes <= 180
              ? Math.round(body.anchors.freshenUpMinutes)
              : appState.anchors.freshenUpMinutes,
          sleep: normalizeHHMM(body.anchors.sleep, appState.anchors.sleep),
        }
      : appState.anchors;

    const result = parseVoiceTranscript(transcript, activeAnchors, speechLang);
    res.json(result);
  });

  app.put('/api/anchors', (req, res) => {
    const body = req.body as Partial<RoutineAnchors> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid anchors payload' });
      return;
    }

    const updated: RoutineAnchors = {
      wake: normalizeHHMM(body.wake, appState.anchors.wake),
      college: normalizeHHMM(body.college, appState.anchors.college),
      reachHome: normalizeHHMM(body.reachHome, appState.anchors.reachHome),
      freshenUpMinutes:
        typeof body.freshenUpMinutes === 'number' &&
        Number.isFinite(body.freshenUpMinutes) &&
        body.freshenUpMinutes >= 0 &&
        body.freshenUpMinutes <= 180
          ? Math.round(body.freshenUpMinutes)
          : appState.anchors.freshenUpMinutes,
      sleep: normalizeHHMM(body.sleep, appState.anchors.sleep),
    };

    appState = { ...appState, anchors: updated };
    saveState(appState);
    res.json(appState);
  });

  app.post('/api/schedule/commit', (req, res) => {
    const body = req.body as CommitSchedulePayload | undefined;
    if (!body || !Array.isArray(body.tasks) || !Array.isArray(body.blocks)) {
      res.status(400).json({ error: 'tasks and blocks arrays are required' });
      return;
    }

    const nextAnchors = { ...appState.anchors };
    if (body.routineOverride && body.routineOverride.anchorKey === 'reachHome') {
      nextAnchors.reachHome = normalizeHHMM(body.routineOverride.newTime, nextAnchors.reachHome);
    }

    const now = new Date().toISOString();
    const idSuffix = Date.now().toString(36);
    const idMap = new Map<string, string>();

    const newTodos: TodoItem[] = body.tasks
      .filter((t) => t && typeof t.title === 'string' && t.title.trim().length > 0)
      .map((t, idx) => {
        const permanentId = `todo-${idSuffix}-${idx}`;
        idMap.set(t.id, permanentId);
        return {
          id: permanentId,
          title: t.title.trim().slice(0, 200),
          kind: t.kind === 'study' || t.kind === 'reminder' ? t.kind : 'task',
          dayScope: t.dayScope === 'tonight' || t.dayScope === 'tomorrow' ? t.dayScope : 'today',
          scheduledTime: t.scheduledTime ? normalizeHHMM(t.scheduledTime, '21:00') : null,
          durationMinutes: typeof t.durationMinutes === 'number' ? t.durationMinutes : null,
          completed: false,
          originalSnippet: typeof t.originalSnippet === 'string' ? t.originalSnippet.slice(0, 300) : '',
          detectedLanguageMix: t.detectedLanguageMix ?? 'English',
          createdAt: now,
        };
      });

    const newBlocks: ScheduleBlock[] = body.blocks
      .filter((b) => b && typeof b.title === 'string' && b.title.trim().length > 0)
      .map((b, idx) => {
        const start = normalizeHHMM(b.startTime, '21:00');
        const isPoint = Boolean(b.isPointInTime) || b.endTime === b.startTime;
        return {
          id: `block-${idSuffix}-${idx}`,
          linkedTodoId: idMap.get(b.linkedTaskId),
          title: b.title.trim().slice(0, 200),
          type: b.type === 'study' || b.type === 'reminder' ? b.type : 'task',
          startTime: start,
          endTime: isPoint ? start : normalizeHHMM(b.endTime, '21:30'),
          dayScope: b.dayScope === 'tonight' || b.dayScope === 'tomorrow' ? b.dayScope : 'today',
          isPointInTime: isPoint,
          note: typeof b.calculationNote === 'string' ? b.calculationNote.slice(0, 200) : null,
        };
      });

    appState = {
      anchors: nextAnchors,
      todos: [...newTodos, ...appState.todos],
      blocks: [...appState.blocks, ...newBlocks],
    };
    saveState(appState);
    res.json(appState);
  });

  app.patch('/api/todos/:id', (req, res) => {
    const { id } = req.params;
    const body = req.body as { completed?: unknown } | undefined;
    if (!body || typeof body.completed !== 'boolean') {
      res.status(400).json({ error: 'completed boolean is required' });
      return;
    }

    const exists = appState.todos.some((t) => t.id === id);
    if (!exists) {
      res.status(404).json({ error: 'Todo item not found' });
      return;
    }

    appState = {
      ...appState,
      todos: appState.todos.map((t) => (t.id === id ? { ...t, completed: body.completed as boolean } : t)),
    };
    saveState(appState);
    res.json(appState);
  });

  app.delete('/api/todos/:id', (req, res) => {
    const { id } = req.params;
    appState = {
      ...appState,
      todos: appState.todos.filter((t) => t.id !== id),
      blocks: appState.blocks.filter((b) => b.linkedTodoId !== id),
    };
    saveState(appState);
    res.json(appState);
  });

  app.delete('/api/blocks/:id', (req, res) => {
    const { id } = req.params;
    appState = {
      ...appState,
      blocks: appState.blocks.filter((b) => b.id !== id),
    };
    saveState(appState);
    res.json(appState);
  });

  app.post('/api/reset', (_req, res) => {
    appState = createInitialState();
    saveState(appState);
    res.json(appState);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Aura server running on http://localhost:${PORT}`);
  });
}

startServer();
