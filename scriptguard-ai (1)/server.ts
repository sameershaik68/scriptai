import dotenv from 'dotenv';
dotenv.config();

import express, { type NextFunction, type Request, type Response } from 'express';
import mammoth from 'mammoth';
import multer from 'multer';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import {
  buildCharacterProfiles,
  calculateContinuityHealthScore,
  detectDuplicateScenes,
  retrieveRelevantScenes,
  sceneToSearchableText,
} from './src/shared/ragEngine';
import { createDemoStoreState, DEMO_PROJECT_ID } from './src/shared/sampleProject';
import {
  detectEpisodeBoundaries,
  parseScriptToScenes,
  sanitizeFilename,
} from './src/shared/scriptParser';
import type {
  ChatMessage,
  ContradictionIssue,
  CorrectionHistoryEntry,
  EpisodeRecord,
  IssueStatus,
  ProjectBundle,
  ProjectRecord,
  SceneRecord,
} from './src/shared/types';
import {
  analyzeScriptsWithGemini,
  answerRagQuestionWithGemini,
  generateEmbeddingsBatch,
  generateSingleEmbedding,
  hasGeminiKey,
  normalizeGeminiError,
  runFurtherAnalysisWithGemini,
} from './server/geminiService';
import { loadStore, resetDemoStore, saveStore } from './server/store';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '5mb' }));

const ALLOWED_EXTENSIONS = new Set(['.txt', '.pdf', '.docx', '.fountain', '.md']);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 12 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(
        new Error(
          `Unsupported file type "${ext || 'unknown'}". Upload TXT, PDF, DOCX, Fountain, or MD files.`
        )
      );
      return;
    }
    cb(null, true);
  },
});

async function extractTextFromUpload(file: Express.Multer.File): Promise<{ text: string; fileType: string }> {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (ext === '.docx') {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    return { text: (result.value || '').trim(), fileType: 'DOCX' };
  }
  if (ext === '.pdf') {
    try {
      const { extractText } = await import('unpdf');
      const uint8 = new Uint8Array(file.buffer);
      const parsed = await extractText(uint8, { mergePages: true });
      const text = Array.isArray(parsed.text) ? parsed.text.join('\n') : String(parsed.text || '');
      return { text: text.trim(), fileType: 'PDF' };
    } catch (pdfErr) {
      throw new Error(
        `Failed to parse PDF "${sanitizeFilename(file.originalname)}": ${pdfErr instanceof Error ? pdfErr.message : 'Unreadable PDF'}`
      );
    }
  }
  return {
    text: file.buffer.toString('utf-8').trim(),
    fileType: ext.replace('.', '').toUpperCase() || 'TXT',
  };
}

function getProjectBundle(projectId: string): ProjectBundle | null {
  const store = loadStore();
  const project = store.projects.find((p) => p.id === projectId);
  if (!project) return null;
  return {
    project,
    episodes: store.episodes
      .filter((e) => e.projectId === projectId)
      .sort((a, b) => a.season - b.season || a.episodeNumber - b.episodeNumber),
    scenes: store.scenes
      .filter((s) => s.projectId === projectId)
      .sort(
        (a, b) =>
          a.season - b.season ||
          a.episodeNumber - b.episodeNumber ||
          a.sceneNumber - b.sceneNumber
      ),
    issues: store.issues.filter((i) => i.projectId === projectId),
    correctionHistory: store.correctionHistory
      .filter((h) => h.projectId === projectId)
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    chatMessages: store.chatMessages
      .filter((m) => m.projectId === projectId)
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp)),
  };
}

function stripEmbeddings<T extends SceneRecord>(scenes: T[]): Array<Omit<T, 'embedding'>> {
  return scenes.map(({ embedding: _emb, ...rest }) => rest);
}

// ---------- Health & Bootstrap ----------

app.get('/api/health', (_req: Request, res: Response) => {
  const store = loadStore();
  res.json({
    ok: true,
    geminiConfigured: hasGeminiKey(),
    model: store.settings.model,
    projectCount: store.projects.length,
    ragEngine: hasGeminiKey()
      ? 'Hybrid Semantic (gemini-embedding-2 + BM25)'
      : 'Local Lexical BM25 Index (attach GEMINI_API_KEY for semantic embeddings)',
  });
});

app.get('/api/bootstrap', (_req: Request, res: Response) => {
  const store = loadStore();
  res.json({
    projects: store.projects,
    settings: store.settings,
    geminiConfigured: hasGeminiKey(),
    counts: store.projects.reduce<Record<string, { episodes: number; scenes: number; issues: number }>>(
      (acc, proj) => {
        acc[proj.id] = {
          episodes: store.episodes.filter((e) => e.projectId === proj.id).length,
          scenes: store.scenes.filter((s) => s.projectId === proj.id).length,
          issues: store.issues.filter((i) => i.projectId === proj.id).length,
        };
        return acc;
      },
      {}
    ),
  });
});

// ---------- Projects CRUD ----------

const createProjectSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(600).optional().default(''),
  genre: z.string().trim().max(60).optional().default('Drama'),
  tagline: z.string().trim().max(160).optional().default(''),
});

app.post('/api/projects', (req: Request, res: Response) => {
  const parsed = createProjectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid project details.' });
    return;
  }

  const store = loadStore();
  const now = new Date().toISOString();
  const id = `proj-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const project: ProjectRecord = {
    id,
    name: parsed.data.name,
    description: parsed.data.description,
    genre: parsed.data.genre,
    tagline: parsed.data.tagline || `${parsed.data.genre} continuity workspace`,
    seasonCount: 1,
    isDemo: false,
    createdAt: now,
    updatedAt: now,
    analysisMode: 'none',
  };

  store.projects.unshift(project);
  saveStore(store);
  res.status(201).json({ project });
});

app.get('/api/projects/:projectId', (req: Request, res: Response) => {
  const bundle = getProjectBundle(String(req.params.projectId));
  if (!bundle) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }

  const health = calculateContinuityHealthScore(bundle.issues, bundle.scenes.length);
  const characters = buildCharacterProfiles(bundle.scenes, bundle.issues);
  const duplicates = detectDuplicateScenes(bundle.scenes);

  res.json({
    ...bundle,
    scenes: stripEmbeddings(bundle.scenes),
    health,
    characters,
    duplicates,
    geminiConfigured: hasGeminiKey(),
  });
});

app.delete('/api/projects/:projectId', (req: Request, res: Response) => {
  const projectId = String(req.params.projectId);
  const store = loadStore();
  if (!store.projects.some((p) => p.id === projectId)) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }

  store.projects = store.projects.filter((p) => p.id !== projectId);
  store.episodes = store.episodes.filter((e) => e.projectId !== projectId);
  store.scenes = store.scenes.filter((s) => s.projectId !== projectId);
  store.issues = store.issues.filter((i) => i.projectId !== projectId);
  store.correctionHistory = store.correctionHistory.filter((h) => h.projectId !== projectId);
  store.chatMessages = store.chatMessages.filter((m) => m.projectId !== projectId);
  saveStore(store);
  res.json({ deleted: true, projectId });
});

app.post('/api/demo/reset', (_req: Request, res: Response) => {
  const fresh = resetDemoStore();
  res.json({
    ok: true,
    projectId: DEMO_PROJECT_ID,
    projects: fresh.projects,
  });
});

// ---------- Script Upload & Processing Pipeline ----------

app.post('/api/projects/:projectId/upload', upload.array('files', 12), async (req: Request, res: Response) => {
  try {
    const projectId = String(req.params.projectId);
    const store = loadStore();
    const project = store.projects.find((p) => p.id === projectId);
    if (!project) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }

    const files = (req.files as Express.Multer.File[]) || [];
    if (files.length === 0) {
      res.status(400).json({ error: 'No script files were uploaded.' });
      return;
    }

    let metaList: Array<{ season?: number; episodeNumber?: number; title?: string; description?: string }> = [];
    if (typeof req.body.metadata === 'string') {
      try {
        const parsedMeta = JSON.parse(req.body.metadata);
        if (Array.isArray(parsedMeta)) metaList = parsedMeta;
      } catch {
        metaList = [];
      }
    }

    const processedEpisodes: EpisodeRecord[] = [];
    const processedScenes: SceneRecord[] = [];
    const warnings: string[] = [];
    const now = new Date().toISOString();

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const safeName = sanitizeFilename(file.originalname);
      const extracted = await extractTextFromUpload(file);

      if (!extracted.text || extracted.text.length < 15) {
        warnings.push(
          `File "${safeName}" contained insufficient readable text and was skipped.`
        );
        continue;
      }

      const meta = metaList[i] || {};
      const season = Math.max(1, Number(meta.season) || 1);
      const boundaries = detectEpisodeBoundaries(extracted.text);

      for (let b = 0; b < boundaries.length; b++) {
        const section = boundaries[b];
        const existingMaxEp = store.episodes
          .filter((e) => e.projectId === projectId && e.season === season)
          .reduce((max, e) => Math.max(max, e.episodeNumber), 0);

        const epNumber =
          section.episodeNumber ||
          (boundaries.length === 1 && Number(meta.episodeNumber)
            ? Number(meta.episodeNumber)
            : existingMaxEp + processedEpisodes.length + 1);

        const epTitle =
          section.title ||
          (boundaries.length === 1 && meta.title?.trim()
            ? meta.title.trim()
            : safeName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));

        const parsedScenes = parseScriptToScenes({
          projectId,
          season,
          episodeNumber: epNumber,
          episodeTitle: epTitle,
          sourceFile: safeName,
          rawText: section.content,
        });

        const epId = `${projectId}-s${season}-e${epNumber}-${Date.now()}-${b}`;
        const episode: EpisodeRecord = {
          id: epId,
          projectId,
          season,
          episodeNumber: epNumber,
          title: epTitle,
          description:
            meta.description?.trim() ||
            `Extracted ${parsedScenes.length} scene${parsedScenes.length === 1 ? '' : 's'} from ${safeName}.`,
          sourceFile: safeName,
          fileType: extracted.fileType,
          rawText: section.content,
          sceneIds: parsedScenes.map((s) => s.id),
          uploadedAt: now,
          isDemo: false,
        };

        // Ensure unique scene IDs if re-uploading same episode number
        const uniqueScenes = parsedScenes.map((sc) => ({
          ...sc,
          id: `${epId}-sc${sc.sceneNumber}`,
        }));
        episode.sceneIds = uniqueScenes.map((s) => s.id);

        processedEpisodes.push(episode);
        processedScenes.push(...uniqueScenes);
      }
    }

    if (processedEpisodes.length === 0) {
      res.status(400).json({
        error: warnings[0] || 'No valid episodes could be extracted from the uploaded files.',
        warnings,
      });
      return;
    }

    // Attempt optional Gemini semantic embeddings (non-blocking if key unavailable)
    const embeddingUsed = hasGeminiKey();
    if (embeddingUsed && processedScenes.length <= 40) {
      const vectors = await generateEmbeddingsBatch(
        processedScenes.map((s) => sceneToSearchableText(s))
      );
      if (vectors) {
        for (let idx = 0; idx < processedScenes.length; idx++) {
          processedScenes[idx].embedding = vectors[idx];
        }
      }
    }

    store.episodes.push(...processedEpisodes);
    store.scenes.push(...processedScenes);
    project.updatedAt = now;
    const maxSeason = store.episodes
      .filter((e) => e.projectId === projectId)
      .reduce((m, e) => Math.max(m, e.season), 1);
    project.seasonCount = maxSeason;
    saveStore(store);

    const duplicates = detectDuplicateScenes(
      store.scenes.filter((s) => s.projectId === projectId)
    );

    res.status(201).json({
      episodesAdded: processedEpisodes,
      scenesAdded: stripEmbeddings(processedScenes),
      embeddingsGenerated: processedScenes.some((s) => (s.embedding?.length ?? 0) > 0),
      warnings,
      duplicates,
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to process uploaded scripts.',
    });
  }
});

// Delete a single episode and its scenes
app.delete('/api/projects/:projectId/episodes/:episodeId', (req: Request, res: Response) => {
  const { projectId, episodeId } = req.params;
  const store = loadStore();
  const target = store.episodes.find((e) => e.id === episodeId && e.projectId === projectId);
  if (!target) {
    res.status(404).json({ error: 'Episode not found.' });
    return;
  }
  const removeSceneIds = new Set(target.sceneIds);
  store.episodes = store.episodes.filter((e) => e.id !== episodeId);
  store.scenes = store.scenes.filter((s) => !removeSceneIds.has(s.id));
  saveStore(store);
  res.json({ deleted: true, episodeId });
});

// ---------- Analysis (Demo & Live Gemini) ----------

app.post('/api/projects/:projectId/analyze', async (req: Request, res: Response) => {
  const projectId = String(req.params.projectId);
  const mode = req.body?.mode === 'demo' ? 'demo' : 'gemini';
  const store = loadStore();
  const project = store.projects.find((p) => p.id === projectId);

  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }

  const projectScenes = store.scenes
    .filter((s) => s.projectId === projectId)
    .sort((a, b) => a.episodeNumber - b.episodeNumber || a.sceneNumber - b.sceneNumber);

  if (projectScenes.length === 0) {
    res.status(400).json({ error: 'Upload and process at least one script episode before running analysis.' });
    return;
  }

  const now = new Date().toISOString();

  if (mode === 'demo' && project.isDemo) {
    const freshDemo = createDemoStoreState();
    const demoIssues = freshDemo.issues.map((i) => ({ ...i, updatedAt: now }));
    // Preserve any existing user resolution statuses on rerun
    const existingById = new Map(
      store.issues.filter((i) => i.projectId === projectId).map((i) => [i.issue_id, i])
    );
    const merged = demoIssues.map((di) => {
      const prev = existingById.get(di.issue_id);
      return prev
        ? { ...di, status: prev.status, editedSuggestion: prev.editedSuggestion }
        : di;
    });

    store.issues = [
      ...store.issues.filter((i) => i.projectId !== projectId),
      ...merged,
    ];
    project.lastAnalyzedAt = now;
    project.analysisMode = 'demo';
    project.updatedAt = now;
    saveStore(store);

    res.json({
      mode: 'demo',
      issues: merged,
      health: calculateContinuityHealthScore(merged, projectScenes.length),
      characters: buildCharacterProfiles(projectScenes, merged),
      scenesAnalyzed: projectScenes.length,
    });
    return;
  }

  try {
    const detectedIssues = await analyzeScriptsWithGemini({
      projectId,
      projectName: project.name,
      scenes: projectScenes,
      model: store.settings.model,
    });

    store.issues = [
      ...store.issues.filter((i) => i.projectId !== projectId),
      ...detectedIssues,
    ];
    project.lastAnalyzedAt = now;
    project.analysisMode = 'gemini';
    project.updatedAt = now;
    saveStore(store);

    res.json({
      mode: 'gemini',
      model: store.settings.model,
      issues: detectedIssues,
      health: calculateContinuityHealthScore(detectedIssues, projectScenes.length),
      characters: buildCharacterProfiles(projectScenes, detectedIssues),
      scenesAnalyzed: projectScenes.length,
    });
  } catch (err) {
    const norm = normalizeGeminiError(err);
    res.status(norm.status).json({ error: norm.message });
  }
});

// ---------- RAG Search ----------

const searchSchema = z.object({
  query: z.string().trim().min(1).max(400),
  episodeFilter: z.number().int().nullable().optional(),
  characterFilter: z.string().trim().nullable().optional(),
  locationFilter: z.string().trim().nullable().optional(),
  topK: z.number().int().min(1).max(15).optional(),
});

app.post('/api/projects/:projectId/search', async (req: Request, res: Response) => {
  const projectId = String(req.params.projectId);
  const parsed = searchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid search request.' });
    return;
  }

  const store = loadStore();
  const scenes = store.scenes.filter((s) => s.projectId === projectId);
  const queryEmbedding = hasGeminiKey()
    ? await generateSingleEmbedding(parsed.data.query)
    : undefined;

  const results = retrieveRelevantScenes(scenes, parsed.data.query, {
    topK: parsed.data.topK ?? store.settings.topK,
    minScore: 0.05,
    episodeFilter: parsed.data.episodeFilter ?? null,
    characterFilter: parsed.data.characterFilter ?? null,
    locationFilter: parsed.data.locationFilter ?? null,
    queryEmbedding,
  });

  res.json({
    results: results.map((r) => ({
      ...r,
      scene: stripEmbeddings([r.scene])[0],
    })),
    semanticEnabled: Boolean(queryEmbedding),
  });
});

// ---------- Correction Studio Actions ----------

const issueActionSchema = z.object({
  action: z.enum([
    'Accept Suggestion',
    'Reject Suggestion',
    'Edit Suggestion',
    'Mark as Intentional',
    'Request Further Analysis',
  ]),
  note: z.string().trim().max(600).optional(),
  suggestionText: z.string().trim().max(1500).optional(),
});

app.patch('/api/projects/:projectId/issues/:issueId', async (req: Request, res: Response) => {
  const projectId = String(req.params.projectId);
  const issueId = String(req.params.issueId);
  const parsed = issueActionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid correction action.' });
    return;
  }

  const store = loadStore();
  const issue = store.issues.find(
    (i) => i.projectId === projectId && i.issue_id === issueId
  );
  if (!issue) {
    res.status(404).json({ error: 'Contradiction issue not found.' });
    return;
  }

  const prevStatus = issue.status;
  const now = new Date().toISOString();
  let nextStatus: IssueStatus = prevStatus;
  let note = parsed.data.note || '';

  if (parsed.data.action === 'Request Further Analysis') {
    const projectScenes = store.scenes.filter((s) => s.projectId === projectId);
    const retrieved = retrieveRelevantScenes(
      projectScenes,
      `${issue.category} ${issue.description} ${issue.scene_a.evidence} ${issue.scene_b.evidence}`,
      { topK: 5, minScore: 0.05 }
    ).map((r) => r.scene);

    try {
      const deepNote = await runFurtherAnalysisWithGemini({
        issue,
        relatedScenes: retrieved,
        model: store.settings.model,
      });
      note = deepNote;
    } catch (err) {
      const norm = normalizeGeminiError(err);
      res.status(norm.status).json({ error: norm.message });
      return;
    }
  } else if (parsed.data.action === 'Accept Suggestion') {
    nextStatus = 'Accepted';
    note = note || 'Accepted recommended revision (original script preserved untouched).';
  } else if (parsed.data.action === 'Reject Suggestion') {
    nextStatus = 'Rejected';
    note = note || 'Dismissed suggested revision after review.';
  } else if (parsed.data.action === 'Mark as Intentional') {
    nextStatus = 'Intentional';
    note = note || 'Flagged as intentional creative choice or plot hook.';
  } else if (parsed.data.action === 'Edit Suggestion') {
    if (!parsed.data.suggestionText) {
      res.status(400).json({ error: 'Please provide revised suggestion text.' });
      return;
    }
    nextStatus = 'Edited';
    issue.editedSuggestion = parsed.data.suggestionText;
    note = note || 'Saved custom editorial revision note.';
  }

  issue.status = nextStatus;
  issue.updatedAt = now;

  const entry: CorrectionHistoryEntry = {
    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    projectId,
    issueId,
    action: parsed.data.action,
    previousStatus: prevStatus,
    newStatus: nextStatus,
    note,
    suggestionText: parsed.data.suggestionText,
    timestamp: now,
  };
  store.correctionHistory.unshift(entry);
  saveStore(store);

  const projectScenes = store.scenes.filter((s) => s.projectId === projectId);
  const projectIssues = store.issues.filter((i) => i.projectId === projectId);

  res.json({
    issue,
    historyEntry: entry,
    health: calculateContinuityHealthScore(projectIssues, projectScenes.length),
  });
});

// ---------- RAG AI Assistant Chat ----------

const chatSchema = z.object({
  question: z.string().trim().min(1).max(2000),
  attachmentText: z.string().max(15000).optional(),
  attachmentName: z.string().max(120).optional(),
});

app.post('/api/projects/:projectId/chat', async (req: Request, res: Response) => {
  const projectId = String(req.params.projectId);
  const parsed = chatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a question to ask SCRIPTGUARD AI.' });
    return;
  }

  const store = loadStore();
  const project = store.projects.find((p) => p.id === projectId);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }

  const scenes = store.scenes.filter((s) => s.projectId === projectId);
  const queryEmbedding = hasGeminiKey()
    ? await generateSingleEmbedding(parsed.data.question)
    : undefined;

  const retrieved = retrieveRelevantScenes(scenes, parsed.data.question, {
    topK: store.settings.topK,
    minScore: Math.min(store.settings.minScore, 0.08),
    queryEmbedding,
  });

  const now = new Date().toISOString();
  const userMessage: ChatMessage = {
    id: `msg-u-${Date.now()}`,
    projectId,
    role: 'user',
    content: parsed.data.question,
    attachmentName: parsed.data.attachmentName,
    timestamp: now,
  };

  const priorHistory = store.chatMessages.filter((m) => m.projectId === projectId);

  try {
    const { answer, citations } = await answerRagQuestionWithGemini({
      question: parsed.data.question,
      projectName: project.name,
      retrieved,
      history: priorHistory,
      attachmentText: parsed.data.attachmentText,
      model: store.settings.model,
    });

    const assistantMessage: ChatMessage = {
      id: `msg-a-${Date.now() + 1}`,
      projectId,
      role: 'assistant',
      content: answer,
      citations,
      timestamp: new Date().toISOString(),
    };

    store.chatMessages.push(userMessage, assistantMessage);
    saveStore(store);

    res.json({
      userMessage,
      assistantMessage,
      retrievalMode: queryEmbedding ? 'semantic-hybrid' : 'lexical-bm25',
    });
  } catch (err) {
    const norm = normalizeGeminiError(err);
    // Still return retrieved scene citations cleanly so user sees the real retrieval step & real AI error
    res.status(norm.status).json({
      error: norm.message,
      retrievedCitations: retrieved.map((r) => ({
        episode: r.scene.episodeNumber,
        episodeTitle: r.scene.episodeTitle,
        sceneLabel: r.scene.sceneLabel,
        sceneId: r.scene.id,
        heading: r.scene.heading,
        snippet: r.scene.rawText.slice(0, 220),
        score: r.score,
      })),
    });
  }
});

app.delete('/api/projects/:projectId/chat', (req: Request, res: Response) => {
  const projectId = String(req.params.projectId);
  const store = loadStore();
  store.chatMessages = store.chatMessages.filter((m) => m.projectId !== projectId);
  saveStore(store);
  res.json({ cleared: true });
});

// ---------- Settings ----------

const settingsSchema = z.object({
  model: z.enum(['gemini-helium', 'gemini-3.5-flash-lite']).optional(),
  topK: z.number().int().min(1).max(12).optional(),
  minScore: z.number().min(0).max(0.9).optional(),
  theme: z.enum(['dark', 'light']).optional(),
  voiceEnabled: z.boolean().optional(),
  autoSkipIntro: z.boolean().optional(),
});

app.patch('/api/settings', (req: Request, res: Response) => {
  const parsed = settingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid settings update.' });
    return;
  }
  const store = loadStore();
  store.settings = { ...store.settings, ...parsed.data };
  saveStore(store);
  res.json({ settings: store.settings });
});

// Global error handler (including multer file filter/size errors)
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[Server Error]', err.message);
  res.status(400).json({ error: err.message || 'Request failed.' });
});

// ---------- Vite / Static Serving ----------

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SCRIPTGUARD AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
