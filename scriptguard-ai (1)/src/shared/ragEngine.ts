import type {
  CharacterProfile,
  ContradictionIssue,
  HealthScoreBreakdown,
  RetrievalResult,
  SceneRecord,
} from './types';

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'that',
  'this',
  'with',
  'from',
  'your',
  'have',
  'were',
  'what',
  'when',
  'where',
  'which',
  'there',
  'their',
  'about',
  'into',
  'would',
  'could',
  'should',
  'does',
  'did',
  'are',
  'was',
  'has',
  'had',
  'but',
  'not',
  'all',
  'any',
  'can',
  'will',
  'been',
  'they',
  'them',
  'then',
  'than',
  'just',
  'only',
  'also',
  'very',
  'every',
  'each',
  'show',
  'find',
  'tell',
  'between',
  'across',
  'scene',
  'scenes',
  'episode',
  'episodes',
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

export function sceneToSearchableText(scene: SceneRecord): string {
  return [
    `Season ${scene.season} Episode ${scene.episodeNumber} ${scene.episodeTitle}`,
    scene.sceneLabel,
    scene.heading,
    `Location: ${scene.location}`,
    `Characters: ${scene.characters.join(', ')}`,
    `Objects: ${scene.objects.join(', ')}`,
    `Timeline: ${scene.timelineReferences.join(', ')}`,
    scene.isFlashback ? 'FLASHBACK' : '',
    scene.rawText,
  ]
    .filter(Boolean)
    .join('\n');
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export interface RetrievalOptions {
  topK?: number;
  minScore?: number;
  episodeFilter?: number | null;
  characterFilter?: string | null;
  locationFilter?: string | null;
  queryEmbedding?: number[];
}

export function retrieveRelevantScenes(
  scenes: SceneRecord[],
  query: string,
  options: RetrievalOptions = {}
): RetrievalResult[] {
  const {
    topK = 5,
    minScore = 0.08,
    episodeFilter = null,
    characterFilter = null,
    locationFilter = null,
    queryEmbedding,
  } = options;

  let candidates = scenes;
  if (episodeFilter !== null && episodeFilter !== undefined) {
    candidates = candidates.filter((s) => s.episodeNumber === episodeFilter);
  }
  if (characterFilter) {
    const cf = characterFilter.toLowerCase();
    candidates = candidates.filter((s) =>
      s.characters.some((c) => c.toLowerCase().includes(cf))
    );
  }
  if (locationFilter) {
    const lf = locationFilter.toLowerCase();
    candidates = candidates.filter((s) => s.location.toLowerCase().includes(lf));
  }

  if (candidates.length === 0) return [];

  const queryTokens = tokenize(query);
  // Extract explicit episode numbers mentioned in the query (e.g., "Episode 3")
  const epMatches = Array.from(query.matchAll(/\b(?:episode|ep\.?)\s*(\d+)\b/gi)).map((m) =>
    Number(m[1])
  );

  // Build document frequency for BM25-like weighting
  const docTokensList = candidates.map((scene) => tokenize(sceneToSearchableText(scene)));
  const df = new Map<string, number>();
  for (const tokens of docTokensList) {
    const unique = new Set(tokens);
    for (const token of unique) {
      df.set(token, (df.get(token) ?? 0) + 1);
    }
  }
  const N = candidates.length;
  const avgLen =
    docTokensList.reduce((acc, tokens) => acc + tokens.length, 0) / Math.max(1, N);

  const rawResults: RetrievalResult[] = candidates.map((scene, idx) => {
    const tokens = docTokensList[idx];
    const tf = new Map<string, number>();
    for (const t of tokens) {
      tf.set(t, (tf.get(t) ?? 0) + 1);
    }

    let bm25 = 0;
    const matchedTerms = new Set<string>();
    const k1 = 1.4;
    const b = 0.75;
    for (const qt of queryTokens) {
      const freq = tf.get(qt) ?? 0;
      if (freq > 0) {
        matchedTerms.add(qt);
        const docFreq = df.get(qt) ?? 0;
        const idf = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));
        const denom = freq + k1 * (1 - b + (b * tokens.length) / Math.max(1, avgLen));
        bm25 += idf * ((freq * (k1 + 1)) / denom);
      }
    }

    // Normalize lexical score to [0, 1]
    const maxPossible = Math.max(1, queryTokens.length * 1.45);
    let lexicalScore = Math.min(1, bm25 / maxPossible);

    // Boost exact character/object/episode mentions
    const queryLower = query.toLowerCase();
    if (epMatches.includes(scene.episodeNumber)) {
      lexicalScore = Math.min(1, lexicalScore + 0.25);
    }
    for (const ch of scene.characters) {
      const firstName = ch.replace(/^Dr\.\s+|^Cmdr\.\s+/i, '').split(' ')[0].toLowerCase();
      if (firstName.length >= 3 && queryLower.includes(firstName)) {
        lexicalScore = Math.min(1, lexicalScore + 0.12);
        matchedTerms.add(firstName);
      }
    }
    for (const obj of scene.objects) {
      if (queryLower.includes(obj.toLowerCase())) {
        lexicalScore = Math.min(1, lexicalScore + 0.18);
        matchedTerms.add(obj.toLowerCase());
      }
    }

    let semanticScore = 0;
    if (queryEmbedding && scene.embedding && scene.embedding.length === queryEmbedding.length) {
      semanticScore = Math.max(0, cosineSimilarity(queryEmbedding, scene.embedding));
    }

    const combinedScore =
      queryEmbedding && scene.embedding?.length
        ? semanticScore * 0.65 + lexicalScore * 0.35
        : lexicalScore;

    return {
      scene,
      score: Number(combinedScore.toFixed(4)),
      lexicalScore: Number(lexicalScore.toFixed(4)),
      semanticScore: Number(semanticScore.toFixed(4)),
      matchedTerms: Array.from(matchedTerms),
    };
  });

  // Deduplicate identical scene IDs and keep top scoring
  const seen = new Set<string>();
  const deduped = rawResults
    .sort((a, b) => b.score - a.score)
    .filter((r) => {
      if (seen.has(r.scene.id)) return false;
      seen.add(r.scene.id);
      return true;
    });

  const filtered = deduped.filter((r) => r.score >= minScore);
  return filtered.slice(0, topK);
}

export function detectDuplicateScenes(scenes: SceneRecord[]): Array<{
  sceneAId: string;
  sceneBId: string;
  similarity: number;
}> {
  const duplicates: Array<{ sceneAId: string; sceneBId: string; similarity: number }> = [];
  const tokenSets = scenes.map((s) => new Set(tokenize(s.rawText)));

  for (let i = 0; i < scenes.length; i++) {
    for (let j = i + 1; j < scenes.length; j++) {
      const a = tokenSets[i];
      const b = tokenSets[j];
      if (a.size < 8 || b.size < 8) continue;
      let intersection = 0;
      for (const token of a) {
        if (b.has(token)) intersection++;
      }
      const union = a.size + b.size - intersection;
      const jaccard = union === 0 ? 0 : intersection / union;
      if (jaccard >= 0.78) {
        duplicates.push({
          sceneAId: scenes[i].id,
          sceneBId: scenes[j].id,
          similarity: Number(jaccard.toFixed(2)),
        });
      }
    }
  }
  return duplicates;
}

export function calculateContinuityHealthScore(
  issues: ContradictionIssue[],
  sceneCount: number
): HealthScoreBreakdown {
  const active = issues.filter(
    (i) => i.status === 'Needs Review' || i.status === 'Edited'
  );
  const resolvedOrIntentional = issues.filter(
    (i) => i.status === 'Accepted' || i.status === 'Rejected' || i.status === 'Intentional'
  ).length;

  const high = active.filter((i) => i.severity === 'High').length;
  const medium = active.filter((i) => i.severity === 'Medium').length;
  const low = active.filter((i) => i.severity === 'Low').length;

  // Weighted penalty normalized loosely by project size so large scripts aren't unfairly zeroed
  const baseWeight = high * 10 + medium * 5 + low * 2;
  const scaleFactor = sceneCount > 12 ? 12 / sceneCount : 1;
  const penalty = Math.min(85, Math.round(baseWeight * (0.65 + 0.35 * scaleFactor)));
  const score = Math.max(15, Math.min(100, 100 - penalty));

  let label: HealthScoreBreakdown['label'] = 'Strong';
  if (score < 50) label = 'Critical';
  else if (score < 70) label = 'Needs Attention';
  else if (score < 85) label = 'Moderate';

  return {
    score,
    totalIssues: issues.length,
    activeIssues: active.length,
    resolvedOrIntentional,
    highSeverityActive: high,
    mediumSeverityActive: medium,
    lowSeverityActive: low,
    sceneCount,
    penalty,
    formulaDescription:
      '100 minus weighted active issue penalty (High = 10 pts, Medium = 5 pts, Low = 2 pts, scaled gently for larger scene counts). Accepted, rejected, and intentional items carry zero penalty.',
    label,
  };
}

export function buildCharacterProfiles(
  scenes: SceneRecord[],
  issues: ContradictionIssue[]
): CharacterProfile[] {
  const sortedScenes = [...scenes].sort(
    (a, b) => a.episodeNumber - b.episodeNumber || a.sceneNumber - b.sceneNumber
  );

  const map = new Map<
    string,
    {
      name: string;
      first: SceneRecord;
      last: SceneRecord;
      episodes: Set<number>;
      sceneCount: number;
      dialogueCount: number;
      coAppearances: Map<string, number>;
      events: CharacterProfile['importantEvents'];
      dialogueHistory: CharacterProfile['dialogueHistory'];
      facts: CharacterProfile['knownFacts'];
      timeline: CharacterProfile['timeline'];
      issueIds: Set<string>;
    }
  >();

  for (const scene of sortedScenes) {
    const present = scene.characters;
    for (const name of present) {
      let entry = map.get(name);
      if (!entry) {
        entry = {
          name,
          first: scene,
          last: scene,
          episodes: new Set(),
          sceneCount: 0,
          dialogueCount: 0,
          coAppearances: new Map(),
          events: [],
          dialogueHistory: [],
          facts: [],
          timeline: [],
          issueIds: new Set(),
        };
        map.set(name, entry);
      }

      entry.last = scene;
      entry.episodes.add(scene.episodeNumber);
      entry.sceneCount += 1;

      for (const other of present) {
        if (other !== name) {
          entry.coAppearances.set(other, (entry.coAppearances.get(other) ?? 0) + 1);
        }
      }

      const charDialogue = scene.dialogue.filter((d) => d.character === name);
      entry.dialogueCount += charDialogue.length;

      for (const d of charDialogue) {
        entry.dialogueHistory.push({
          episode: scene.episodeNumber,
          sceneLabel: scene.sceneLabel,
          line: d.line,
          sceneId: scene.id,
        });

        // Extract factual claims (age, family, jobs, years, locations)
        if (
          /\b(\d{2}\s+years?\s+old|i'?m\s+\d{2}|father|mother|brother|sister|mentor|passed away|died|never\s+|demolished|harbor|observatory|years ago)\b/i.test(
            d.line
          )
        ) {
          entry.facts.push({
            fact: d.line.length > 120 ? `${d.line.slice(0, 117)}...` : d.line,
            episode: scene.episodeNumber,
            sceneLabel: scene.sceneLabel,
            sceneId: scene.id,
            evidence: d.line,
          });
        }
      }

      for (const ev of scene.events.slice(0, 2)) {
        const shortName = name.replace(/^Dr\.\s+|^Cmdr\.\s+/i, '').split(' ')[0];
        if (ev.toLowerCase().includes(shortName.toLowerCase())) {
          entry.events.push({
            episode: scene.episodeNumber,
            sceneLabel: scene.sceneLabel,
            event: ev,
            sceneId: scene.id,
          });
        }
      }

      entry.timeline.push({
        episode: scene.episodeNumber,
        sceneLabel: scene.sceneLabel,
        dateRef: scene.timelineReferences[0] || `Episode ${scene.episodeNumber}`,
        isFlashback: scene.isFlashback,
        summary: scene.events[0] || scene.heading,
        sceneId: scene.id,
      });
    }
  }

  // Link issues to characters mentioned in description or evidence
  for (const issue of issues) {
    const haystack = `${issue.description} ${issue.scene_a.evidence} ${issue.scene_b.evidence} ${issue.reasoning}`.toLowerCase();
    for (const [name, entry] of map.entries()) {
      const shortName = name.replace(/^Dr\.\s+|^Cmdr\.\s+/i, '').split(' ')[0].toLowerCase();
      if (shortName.length >= 3 && haystack.includes(shortName)) {
        entry.issueIds.add(issue.issue_id);
      }
    }
  }

  return Array.from(map.values())
    .sort((a, b) => b.sceneCount - a.sceneCount || b.dialogueCount - a.dialogueCount)
    .map((entry) => {
      const relationships = Array.from(entry.coAppearances.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([target, sharedScenes]) => ({
          target,
          type: sharedScenes >= 3 ? 'Key Collaborator' : 'Connected Character',
          sharedScenes,
        }));

      const epList = Array.from(entry.episodes).sort((a, b) => a - b);
      const background = `Appears in ${epList.length} episode${epList.length === 1 ? '' : 's'} (${entry.sceneCount} scene${entry.sceneCount === 1 ? '' : 's'}, ${entry.dialogueCount} dialogue lines). First introduced in Episode ${entry.first.episodeNumber}, ${entry.first.sceneLabel} at ${entry.first.location}.`;

      return {
        name: entry.name,
        firstAppearance: {
          episode: entry.first.episodeNumber,
          sceneLabel: entry.first.sceneLabel,
          sceneId: entry.first.id,
        },
        lastAppearance: {
          episode: entry.last.episodeNumber,
          sceneLabel: entry.last.sceneLabel,
          sceneId: entry.last.id,
        },
        episodes: epList,
        sceneCount: entry.sceneCount,
        dialogueCount: entry.dialogueCount,
        relationships,
        importantEvents: entry.events.slice(0, 8),
        dialogueHistory: entry.dialogueHistory.slice(0, 20),
        knownFacts: entry.facts.slice(0, 12),
        background,
        timeline: entry.timeline,
        issueIds: Array.from(entry.issueIds),
      };
    });
}
