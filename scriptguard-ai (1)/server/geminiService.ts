import { GoogleGenAI } from '@google/genai';
import type {
  AppSettings,
  ChatCitation,
  ChatMessage,
  ContradictionIssue,
  IssueCategory,
  IssueSeverity,
  RetrievalResult,
  SceneRecord,
} from '../src/shared/types';

export function hasGeminiKey(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'Gemini API key is not configured. Open Settings > Secrets to attach GEMINI_API_KEY.'
    ) as Error & { status?: number };
    err.status = 503;
    throw err;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function normalizeGeminiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const statusMatch =
    (err as { status?: number; statusCode?: number })?.status ||
    (err as { status?: number; statusCode?: number })?.statusCode;

  if (/API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMessage) || statusMatch === 403) {
    return {
      status: 403,
      message:
        'The configured Gemini API key was rejected or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|quota/i.test(rawMessage) || statusMatch === 429) {
    return {
      status: 429,
      message:
        'Gemini API quota reached (429). Please wait a moment or check your billing/quota in Settings > Secrets.',
    };
  }
  if (statusMatch === 503 || /not configured/i.test(rawMessage)) {
    return {
      status: 503,
      message: rawMessage,
    };
  }
  return {
    status: statusMatch && statusMatch >= 400 && statusMatch < 600 ? statusMatch : 500,
    message: rawMessage || 'Unexpected error communicating with Gemini API.',
  };
}

export async function generateEmbeddingsBatch(texts: string[]): Promise<number[][] | null> {
  if (!hasGeminiKey() || texts.length === 0) return null;
  try {
    const ai = getClient();
    const trimmed = texts.map((t) => t.slice(0, 2000));
    const result = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: trimmed,
    });
    const embeddings = result.embeddings?.map((e) => e.values ?? []) ?? [];
    if (embeddings.length === texts.length && embeddings.every((v) => v.length > 0)) {
      return embeddings;
    }
    return null;
  } catch (err) {
    console.warn('[Gemini] Embedding generation fallback to lexical BM25:', err instanceof Error ? err.message : err);
    return null;
  }
}

export async function generateSingleEmbedding(text: string): Promise<number[] | undefined> {
  const batch = await generateEmbeddingsBatch([text]);
  return batch?.[0];
}

const VALID_CATEGORIES = new Set<IssueCategory>([
  'Character Consistency',
  'Object Continuity',
  'Dialogue Consistency',
  'Timeline Consistency',
  'Storyline Consistency',
  'Location Consistency',
]);

const VALID_SEVERITIES = new Set<IssueSeverity>(['High', 'Medium', 'Low']);

export async function analyzeScriptsWithGemini(params: {
  projectId: string;
  projectName: string;
  scenes: SceneRecord[];
  model: AppSettings['model'];
}): Promise<ContradictionIssue[]> {
  const ai = getClient();
  const { projectId, projectName, scenes, model } = params;

  const compactScenes = scenes.slice(0, 48).map((s) => ({
    sceneId: s.id,
    episode: s.episodeNumber,
    episodeTitle: s.episodeTitle,
    scene: s.sceneLabel,
    heading: s.heading,
    location: s.location,
    isFlashback: s.isFlashback,
    timelineReferences: s.timelineReferences,
    characters: s.characters,
    objects: s.objects,
    text: s.rawText.slice(0, 1100),
  }));

  const systemInstruction = `You are SCRIPTGUARD AI, a senior script supervisor and narrative continuity analyst.
Analyze the provided multi-episode screenplay scenes for REAL narrative inconsistencies.
Rules:
1. Check character age, identity, background, family status, knowledge/memory, object ownership/state, dialogue claims, timeline dates/chronology, location state, and plot details.
2. Distinguish genuine contradictions from intentional plot twists or unreliable narrators.
3. Do NOT flag scenes marked isFlashback: true as timeline errors simply because their year is earlier.
4. Quote VERBATIM excerpts from the provided scene text in scene_a.evidence and scene_b.evidence. Never invent scenes or quotes.
5. Confidence scores must honestly reflect evidence quality (0.50 to 0.99).
6. Return strictly a JSON object matching the requested schema.`;

  const interaction = await ai.interactions.create({
    model: model || 'gemini-helium',
    system_instruction: systemInstruction,
    input: `Project: ${projectName}\n\nIndexed Scenes:\n${JSON.stringify(compactScenes)}`,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          issues: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                category: {
                  type: 'string',
                  enum: [
                    'Character Consistency',
                    'Object Continuity',
                    'Dialogue Consistency',
                    'Timeline Consistency',
                    'Storyline Consistency',
                    'Location Consistency',
                  ],
                },
                severity: { type: 'string', enum: ['High', 'Medium', 'Low'] },
                confidence: { type: 'number' },
                classification: {
                  type: 'string',
                  enum: [
                    'Confirmed Contradiction',
                    'Potential Inconsistency',
                    'Plot Twist Candidate',
                  ],
                },
                description: { type: 'string' },
                scene_a_id: { type: 'string' },
                scene_a_episode: { type: 'integer' },
                scene_a_label: { type: 'string' },
                scene_a_evidence: { type: 'string' },
                scene_b_id: { type: 'string' },
                scene_b_episode: { type: 'integer' },
                scene_b_label: { type: 'string' },
                scene_b_evidence: { type: 'string' },
                reasoning: { type: 'string' },
                recommendation: { type: 'string' },
              },
              required: [
                'category',
                'severity',
                'confidence',
                'description',
                'scene_a_episode',
                'scene_a_label',
                'scene_a_evidence',
                'scene_b_episode',
                'scene_b_label',
                'scene_b_evidence',
                'reasoning',
                'recommendation',
              ],
            },
          },
        },
        required: ['issues'],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('Gemini returned an empty analysis response.');
  }

  const parsed = JSON.parse(text) as { issues?: Array<Record<string, unknown>> };
  const rawIssues = Array.isArray(parsed.issues) ? parsed.issues : [];
  const now = new Date().toISOString();

  return rawIssues.map((item, idx) => {
    const epA = Number(item.scene_a_episode) || 1;
    const epB = Number(item.scene_b_episode) || epA;
    const matchA =
      scenes.find((s) => s.id === item.scene_a_id) ||
      scenes.find(
        (s) =>
          s.episodeNumber === epA &&
          s.sceneLabel.toLowerCase() === String(item.scene_a_label ?? '').toLowerCase()
      ) ||
      scenes.find((s) => s.episodeNumber === epA) ||
      scenes[0];
    const matchB =
      scenes.find((s) => s.id === item.scene_b_id) ||
      scenes.find(
        (s) =>
          s.episodeNumber === epB &&
          s.sceneLabel.toLowerCase() === String(item.scene_b_label ?? '').toLowerCase()
      ) ||
      scenes.find((s) => s.episodeNumber === epB) ||
      scenes[0];

    const cat = VALID_CATEGORIES.has(item.category as IssueCategory)
      ? (item.category as IssueCategory)
      : 'Storyline Consistency';
    const sev = VALID_SEVERITIES.has(item.severity as IssueSeverity)
      ? (item.severity as IssueSeverity)
      : 'Medium';
    const confRaw = Number(item.confidence);
    const confidence = Number.isFinite(confRaw)
      ? Math.max(0.1, Math.min(0.99, confRaw > 1 ? confRaw / 100 : confRaw))
      : 0.78;

    return {
      issue_id: `ISSUE-${String(idx + 1).padStart(3, '0')}`,
      projectId,
      category: cat,
      severity: sev,
      confidence: Number(confidence.toFixed(2)),
      classification:
        (item.classification as ContradictionIssue['classification']) ||
        'Potential Inconsistency',
      description: String(item.description || 'Potential narrative inconsistency detected.'),
      scene_a: {
        episode: matchA?.episodeNumber ?? epA,
        scene: matchA?.sceneLabel ?? String(item.scene_a_label || 'Scene 1'),
        sceneId: matchA?.id ?? '',
        evidence: String(item.scene_a_evidence || matchA?.rawText.slice(0, 200) || ''),
      },
      scene_b: {
        episode: matchB?.episodeNumber ?? epB,
        scene: matchB?.sceneLabel ?? String(item.scene_b_label || 'Scene 1'),
        sceneId: matchB?.id ?? '',
        evidence: String(item.scene_b_evidence || matchB?.rawText.slice(0, 200) || ''),
      },
      reasoning: String(item.reasoning || 'Evidence across both scenes conflicts.'),
      recommendation: String(item.recommendation || 'Review both scenes and align narrative facts.'),
      status: 'Needs Review',
      isDemo: false,
      createdAt: now,
      updatedAt: now,
    };
  });
}

export async function runFurtherAnalysisWithGemini(params: {
  issue: ContradictionIssue;
  relatedScenes: SceneRecord[];
  model: AppSettings['model'];
}): Promise<string> {
  const ai = getClient();
  const context = params.relatedScenes
    .slice(0, 6)
    .map(
      (s) =>
        `Episode ${s.episodeNumber} (${s.episodeTitle}), ${s.sceneLabel} [${s.heading}${s.isFlashback ? ' | FLASHBACK' : ''}]:\n${s.rawText}`
    )
    .join('\n\n---\n\n');

  const interaction = await ai.interactions.create({
    model: params.model || 'gemini-helium',
    system_instruction:
      'You are SCRIPTGUARD AI, a veteran TV script supervisor. Provide a concise, evidence-grounded second-pass continuity evaluation. Clearly distinguish confirmed error vs possible intentional twist, and suggest the cleanest single-line fix. Use 2 short paragraphs or 3 crisp bullets.',
    input: `Issue: ${params.issue.issue_id} — ${params.issue.category} (${params.issue.severity})
Description: ${params.issue.description}
Scene A (Ep ${params.issue.scene_a.episode}, ${params.issue.scene_a.scene}): ${params.issue.scene_a.evidence}
Scene B (Ep ${params.issue.scene_b.episode}, ${params.issue.scene_b.scene}): ${params.issue.scene_b.evidence}

Additional retrieved scenes:
${context}`,
    store: false,
  });

  return (
    interaction.output_text?.trim() ||
    'Unable to generate further analysis from the current evidence.'
  );
}

export async function answerRagQuestionWithGemini(params: {
  question: string;
  projectName: string;
  retrieved: RetrievalResult[];
  history: ChatMessage[];
  attachmentText?: string;
  model: AppSettings['model'];
}): Promise<{ answer: string; citations: ChatCitation[] }> {
  const { question, projectName, retrieved, history, attachmentText, model } = params;

  const citations: ChatCitation[] = retrieved.map((r) => ({
    episode: r.scene.episodeNumber,
    episodeTitle: r.scene.episodeTitle,
    sceneLabel: r.scene.sceneLabel,
    sceneId: r.scene.id,
    heading: r.scene.heading,
    snippet: r.scene.rawText.slice(0, 220),
    score: r.score,
  }));

  const ai = getClient();

  const contextBlock =
    retrieved.length > 0
      ? retrieved
          .map(
            (r, i) =>
              `[Source ${i + 1}] Episode ${r.scene.episodeNumber} "${r.scene.episodeTitle}", ${r.scene.sceneLabel} | ${r.scene.heading}${r.scene.isFlashback ? ' (FLASHBACK)' : ''} | Characters: ${r.scene.characters.join(', ')} | Objects: ${r.scene.objects.join(', ')} | Timeline: ${r.scene.timelineReferences.join(', ')}\n${r.scene.rawText}`
          )
          .join('\n\n---\n\n')
      : 'No matching scenes were retrieved from the project index.';

  const historyBlock = history
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content.slice(0, 500)}`)
    .join('\n');

  const attachmentBlock = attachmentText
    ? `\n\nUser-Attached Excerpt:\n${attachmentText.slice(0, 3000)}`
    : '';

  const systemInstruction = `You are SCRIPTGUARD AI Assistant for the project "${projectName}".
Answer strictly using the retrieved screenplay scenes provided below (and any user-attached excerpt).
Rules:
- Cite episode and scene numbers inline (e.g., **Episode 1, Scene 2**).
- Never invent scenes, characters, or facts not present in the sources.
- If the retrieved evidence is insufficient to answer the question, respond clearly: "Insufficient script evidence to determine this."
- Keep answers crisp, analytical, and formatted in clean Markdown.`;

  const interaction = await ai.interactions.create({
    model: model || 'gemini-helium',
    system_instruction: systemInstruction,
    input: `Recent conversation:\n${historyBlock || '(New conversation)'}\n\nRetrieved Script Evidence:\n${contextBlock}${attachmentBlock}\n\nUser Question: ${question}`,
    store: false,
  });

  const answer =
    interaction.output_text?.trim() || 'Insufficient script evidence to determine this.';

  return { answer, citations };
}
