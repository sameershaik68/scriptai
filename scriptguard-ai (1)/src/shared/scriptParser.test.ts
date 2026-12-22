import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectEpisodeBoundaries,
  extractObjectsFromText,
  extractTimelineReferences,
  parseScriptToScenes,
  sanitizeFilename,
} from './scriptParser';

test('parseScriptToScenes extracts scene metadata, dialogue, characters, props, and flashbacks', () => {
  const raw = `EPISODE 3: Borrowed Time

SCENE 1: EXT. NORTH BREAKWATER - MORNING
Date: October 18, 2026.
Leo hands Maya a Brass Chronometer.
LEO: Sorry about the cracked crystal face.
MAYA: Thanks, Leo.

SCENE 2: INT. BLACKRIDGE OBSERVATORY - FLASHBACK - 2019
[FLASHBACK - 2019] Seven years earlier.
ELENA: Always log raw timestamps first.`;

  const scenes = parseScriptToScenes({
    projectId: 'p1',
    season: 1,
    episodeNumber: 3,
    episodeTitle: 'Borrowed Time',
    sourceFile: 'ep3.txt',
    rawText: raw,
  });

  assert.equal(scenes.length, 2);
  assert.equal(scenes[0].sceneLabel, 'Scene 1');
  assert.equal(scenes[0].location, 'North Breakwater');
  assert.equal(scenes[0].isFlashback, false);
  assert.deepEqual(scenes[0].characters.sort(), ['Leo', 'Maya']);
  assert.ok(scenes[0].objects.includes('Brass Chronometer'));
  assert.ok(scenes[0].timelineReferences.some((t) => t.includes('October 18')));

  assert.equal(scenes[1].isFlashback, true);
  assert.ok(scenes[1].characters.includes('Elena'));
  assert.ok(scenes[1].timelineReferences.includes('2019'));
});

test('detectEpisodeBoundaries splits multi-episode files cleanly', () => {
  const multi = `EPISODE 1: Dawn
INT. HARBOR - DAY
MAYA: Hello.
EPISODE 2: Dusk
INT. TOWER - NIGHT
JULIAN: Goodbye.`;

  const sections = detectEpisodeBoundaries(multi);
  assert.equal(sections.length, 2);
  assert.equal(sections[0].episodeNumber, 1);
  assert.equal(sections[0].title, 'Dawn');
  assert.equal(sections[1].episodeNumber, 2);
  assert.equal(sections[1].title, 'Dusk');
});

test('extractObjectsFromText avoids generic duplicates when specific prop matches', () => {
  const objs = extractObjectsFromText('She locked the Blue Cipher Drive using the Red Keycard.');
  assert.ok(objs.includes('Blue Cipher Drive'));
  assert.ok(objs.includes('Red Keycard'));
  assert.equal(objs.includes('Drive'), false);
  assert.equal(objs.includes('Keycard'), false);
});

test('extractTimelineReferences captures explicit dates and relative spans', () => {
  const refs = extractTimelineReferences(
    'The outage happened on October 14, 2026, two years ago and last Tuesday.'
  );
  assert.ok(refs.some((r) => r.includes('October 14, 2026')));
  assert.ok(refs.some((r) => r.toLowerCase().includes('two years ago')));
  assert.ok(refs.some((r) => r.toLowerCase().includes('last tuesday')));
});

test('sanitizeFilename strips unsafe path characters', () => {
  assert.equal(sanitizeFilename('../../etc/passwd script?.pdf'), '.._.._etc_passwd_script_.pdf');
});
