import type { DialogueLine, SceneRecord } from './types';

const KNOWN_OBJECTS = [
  'Brass Chronometer',
  'Blue Cipher Drive',
  'Red Keycard',
  'Silver Compass',
  'Signal Ledger',
  'Encryption Key',
  'Black Box',
  'Satellite Phone',
  'Harbor Map',
  'Tape Recorder',
  'Gold Watch',
  'Master Key',
  'Field Journal',
  'Glass Vial',
  'Copper Ring',
  'Transponder',
  'Compass',
  'Keycard',
  'Chronometer',
  'Drive',
  'Badge',
  'Pistol',
  'Revolver',
  'Flashlight',
  'Laptop',
  'Envelope',
  'Locket',
  'Ring',
];

const STOP_SPEAKERS = new Set([
  'INT',
  'EXT',
  'INT/EXT',
  'INT./EXT',
  'I/E',
  'CUT TO',
  'FADE IN',
  'FADE OUT',
  'FADE TO BLACK',
  'SMASH CUT',
  'DISSOLVE TO',
  'FLASHBACK',
  'END FLASHBACK',
  'SCENE',
  'ACT',
  'TITLE',
  'SUPER',
  'NOTE',
  'CONTINUOUS',
  'LATER',
  'MORNING',
  'NIGHT',
  'DAY',
  'EVENING',
  'DAWN',
  'DUSK',
  'EPISODE',
  'SEASON',
  'THE END',
  'END',
]);

const SCENE_HEADING_REGEX =
  /^(?:SCENE\s+\d+[:.\s-]*\s*)?(INT\.\/EXT\.|EXT\.\/INT\.|INT\/EXT|I\/E\.?|INT\.?|EXT\.?)\s+(.+)$/i;

const EXPLICIT_SCENE_REGEX = /^SCENE\s+(\d+)(?:[:.\s-]+(.*))?$/i;

const DATE_PATTERNS = [
  /\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:,\s*\d{4})?\b/gi,
  /\b(?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\.?\s+\d{1,2}(?:,\s*\d{4})?\b/gi,
  /\b(?:19|20)\d{2}\b/g,
  /\b(?:three|two|four|five|six|seven|ten|\d+)\s+(?:days?|weeks?|months?|years?|winters?|summers?)\s+(?:ago|later|before|after|earlier)\b/gi,
  /\blast\s+(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|night|week|month|year|winter|summer)\b/gi,
  /\b(?:DAY|NIGHT)\s+\d+\b/gi,
];

function cleanSpeakerName(raw: string): string {
  return raw
    .replace(/\([^)]*\)/g, '')
    .replace(/['’]S\s+VOICE$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function toTitleCase(input: string): string {
  return input
    .toLowerCase()
    .split(/\s+/)
    .map((word) => {
      if (!word) return '';
      if (word === 'dr.' || word === 'dr') return 'Dr.';
      if (word === 'cmdr.' || word === 'cmdr') return 'Cmdr.';
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

function parseHeadingParts(heading: string): {
  location: string;
  timeOfDay: string;
  isFlashback: boolean;
} {
  const isFlashback = /flashback|memory|years earlier|\b20\d{2}\b.*past/i.test(heading);
  const cleaned = heading
    .replace(/^SCENE\s+\d+[:.\s-]*/i, '')
    .replace(/^(?:INT\.\/EXT\.|EXT\.\/INT\.|INT\/EXT|I\/E\.?|INT\.?|EXT\.?)\s*/i, '')
    .replace(/\[?FLASHBACK[^\]]*\]?/gi, '')
    .trim();

  const segments = cleaned.split(/\s+[-–—]\s+/);
  const location = (segments[0] || cleaned || 'Unspecified Location')
    .replace(/[()[\]]/g, '')
    .trim();
  const timeOfDay = segments.slice(1).join(' - ').trim() || 'UNSPECIFIED';

  return {
    location: toTitleCase(location),
    timeOfDay: timeOfDay.toUpperCase(),
    isFlashback,
  };
}

export function extractTimelineReferences(text: string): string[] {
  const refs = new Set<string>();
  for (const pattern of DATE_PATTERNS) {
    const matches = text.match(pattern);
    if (matches) {
      for (const m of matches) {
        const cleaned = m.trim().replace(/\s+/g, ' ');
        if (cleaned.length >= 4) {
          refs.add(cleaned);
        }
      }
    }
  }
  return Array.from(refs);
}

export function extractObjectsFromText(text: string): string[] {
  const found = new Set<string>();
  const lower = text.toLowerCase();

  for (const obj of KNOWN_OBJECTS) {
    const objLower = obj.toLowerCase();
    const regex = new RegExp(`\\b${objLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (regex.test(lower)) {
      // Avoid duplicating short generic nouns if a specific phrase matched
      if (obj === 'Drive' && found.has('Blue Cipher Drive')) continue;
      if (obj === 'Keycard' && found.has('Red Keycard')) continue;
      if (obj === 'Chronometer' && found.has('Brass Chronometer')) continue;
      if (obj === 'Compass' && found.has('Silver Compass')) continue;
      found.add(obj);
    }
  }

  return Array.from(found);
}

function extractEventsFromActionLines(actionLines: string[]): string[] {
  const events: string[] = [];
  const verbPattern =
    /\b(locks?|unlocks?|hands?|gives?|discovers?|finds?|reads?|reveals?|arrives?|departs?|destroys?|breaks?|repairs?|shoots?|kills?|warns?|calls?|confesses?|steals?|escapes?|opens?|closes?|checks?|inspects?|leaves?|drops?|hides?|burns?|records?|transmits?|evacuates?|faints?|arrests?|confronts?)\b/i;

  for (const line of actionLines) {
    const trimmed = line.trim();
    if (trimmed.length < 18 || trimmed.length > 220) continue;
    if (trimmed.startsWith('(') || /^[A-Z\s.,'-]{3,}$/.test(trimmed)) continue;
    if (verbPattern.test(trimmed)) {
      events.push(trimmed);
    }
    if (events.length >= 5) break;
  }

  if (events.length === 0 && actionLines.length > 0) {
    const fallback = actionLines.find((l) => l.trim().length > 18);
    if (fallback) {
      events.push(fallback.trim().slice(0, 180));
    }
  }

  return events;
}

export function detectEpisodeBoundaries(text: string): Array<{
  episodeNumber?: number;
  title?: string;
  content: string;
}> {
  const lines = text.split(/\r?\n/);
  const markers: Array<{ index: number; episodeNumber: number; title: string }> = [];

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    const match = trimmed.match(/^(?:EPISODE|EP\.?)\s+(\d+)(?:\s*[:–—-]\s*(.+))?$/i);
    if (match) {
      markers.push({
        index: i,
        episodeNumber: Number(match[1]),
        title: (match[2] || `Episode ${match[1]}`).trim(),
      });
    }
  }

  if (markers.length <= 1) {
    return [{ content: text }];
  }

  const sections: Array<{ episodeNumber?: number; title?: string; content: string }> = [];
  for (let m = 0; m < markers.length; m++) {
    const start = markers[m].index;
    const end = m + 1 < markers.length ? markers[m + 1].index : lines.length;
    sections.push({
      episodeNumber: markers[m].episodeNumber,
      title: markers[m].title,
      content: lines.slice(start, end).join('\n').trim(),
    });
  }

  return sections;
}

export function parseScriptToScenes(params: {
  projectId: string;
  season: number;
  episodeNumber: number;
  episodeTitle: string;
  sourceFile: string;
  rawText: string;
}): SceneRecord[] {
  const { projectId, season, episodeNumber, episodeTitle, sourceFile, rawText } = params;
  const lines = rawText.split(/\r?\n/);

  interface RawChunk {
    heading: string;
    lineStart: number;
    lineEnd: number;
    lines: string[];
  }

  const chunks: RawChunk[] = [];
  let current: RawChunk | null = null;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (/^(?:EPISODE|EP\.?)\s+\d+/i.test(trimmed)) {
      continue;
    }

    const isHeading = SCENE_HEADING_REGEX.test(trimmed);
    const isExplicitScene =
      EXPLICIT_SCENE_REGEX.test(trimmed) &&
      (!current || i - current.lineStart > 1) &&
      !trimmed.includes('.');

    if (isHeading || isExplicitScene) {
      if (current) {
        current.lineEnd = i;
        chunks.push(current);
      }
      current = {
        heading: trimmed,
        lineStart: i + 1,
        lineEnd: lines.length,
        lines: [],
      };
    } else if (current) {
      current.lines.push(rawLine);
    } else if (trimmed.length > 0) {
      current = {
        heading: `INT. ${episodeTitle.toUpperCase()} - OPENING`,
        lineStart: i + 1,
        lineEnd: lines.length,
        lines: [rawLine],
      };
    }
  }

  if (current) {
    current.lineEnd = lines.length;
    chunks.push(current);
  }

  if (chunks.length === 0 && rawText.trim().length > 0) {
    chunks.push({
      heading: `INT. ${episodeTitle.toUpperCase()} - FULL TEXT`,
      lineStart: 1,
      lineEnd: lines.length,
      lines,
    });
  }

  return chunks.map((chunk, idx) => {
    const sceneNumber = idx + 1;
    const sceneLabel = `Scene ${sceneNumber}`;
    const sceneId = `${projectId}-s${season}-e${episodeNumber}-sc${sceneNumber}`;
    const { location, timeOfDay, isFlashback: headingFlashback } = parseHeadingParts(chunk.heading);

    const characters = new Set<string>();
    const dialogue: DialogueLine[] = [];
    const actionLines: string[] = [];

    for (let i = 0; i < chunk.lines.length; i++) {
      const line = chunk.lines[i].trim();
      if (!line) continue;

      // Pattern 1: Inline screenplay style "MAYA: Hello world"
      const inlineMatch = line.match(/^([A-Z][A-Z\s.'-]{1,28}?)(?:\s*\(([^)]+)\))?:\s+(.+)$/);
      if (inlineMatch) {
        const speakerRaw = cleanSpeakerName(inlineMatch[1]);
        if (
          speakerRaw.length >= 2 &&
          !STOP_SPEAKERS.has(speakerRaw.toUpperCase()) &&
          !SCENE_HEADING_REGEX.test(line)
        ) {
          const characterName = toTitleCase(speakerRaw);
          characters.add(characterName);
          dialogue.push({
            character: characterName,
            parenthetical: inlineMatch[2]?.trim(),
            line: inlineMatch[3].trim(),
            lineNumber: chunk.lineStart + i + 1,
          });
          continue;
        }
      }

      // Pattern 2: Standard fountain/screenplay block speaker in ALL CAPS on its own line
      const upperCandidate = line.replace(/\([^)]*\)/g, '').trim();
      const isCue =
        /^[A-Z][A-Z0-9\s.'-]{1,28}$/.test(upperCandidate) &&
        !STOP_SPEAKERS.has(upperCandidate) &&
        upperCandidate.split(/\s+/).length <= 4 &&
        !upperCandidate.endsWith('.') &&
        !/^(?:FLASHBACK|CUT|FADE|EXT|INT|NOTE|DATE|SUPER)/.test(upperCandidate);

      if (isCue && i + 1 < chunk.lines.length) {
        let j = i + 1;
        let parenthetical: string | undefined;
        while (j < chunk.lines.length && chunk.lines[j].trim().startsWith('(')) {
          parenthetical = chunk.lines[j].trim().replace(/^\(|\)$/g, '');
          j++;
        }
        const spokenParts: string[] = [];
        while (j < chunk.lines.length && chunk.lines[j].trim().length > 0) {
          const nextLine = chunk.lines[j].trim();
          if (SCENE_HEADING_REGEX.test(nextLine)) break;
          spokenParts.push(nextLine);
          j++;
        }
        if (spokenParts.length > 0) {
          const characterName = toTitleCase(cleanSpeakerName(line));
          characters.add(characterName);
          dialogue.push({
            character: characterName,
            parenthetical,
            line: spokenParts.join(' '),
            lineNumber: chunk.lineStart + i + 1,
          });
          i = j - 1;
          continue;
        }
      }

      actionLines.push(line);
    }

    const combinedText = [chunk.heading, ...chunk.lines].join('\n').trim();
    const isFlashback =
      headingFlashback || /\bFLASHBACK\b|\bMEMORY OF\b/i.test(chunk.heading) || /^\s*\[FLASHBACK/im.test(combinedText);
    const timelineReferences = extractTimelineReferences(combinedText);
    const objects = extractObjectsFromText(combinedText);
    const events = extractEventsFromActionLines(actionLines);
    const pageNumber = Math.max(1, Math.ceil(chunk.lineStart / 52));

    return {
      id: sceneId,
      projectId,
      season,
      episodeNumber,
      episodeTitle,
      sceneNumber,
      sceneLabel,
      heading: chunk.heading,
      location,
      timeOfDay,
      isFlashback,
      timelineReferences,
      characters: Array.from(characters),
      objects,
      events,
      dialogue,
      rawText: combinedText,
      sourceFile,
      lineStart: chunk.lineStart,
      lineEnd: chunk.lineEnd,
      pageNumber,
    };
  });
}

export function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'script.txt';
}
