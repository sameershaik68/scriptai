import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCharacterProfiles,
  calculateContinuityHealthScore,
  cosineSimilarity,
  detectDuplicateScenes,
  retrieveRelevantScenes,
} from './ragEngine';
import { createDemoStoreState } from './sampleProject';

test('retrieveRelevantScenes retrieves verbatim source scenes for father contradiction', () => {
  const state = createDemoStoreState();
  const results = retrieveRelevantScenes(
    state.scenes,
    'father passed away 2018 last Tuesday',
    { topK: 4 }
  );

  assert.ok(results.length >= 2);
  const topIds = results.map((r) => `E${r.scene.episodeNumber}S${r.scene.sceneNumber}`);
  assert.ok(topIds.includes('E1S2'));
  assert.ok(topIds.includes('E6S1'));
});

test('retrieveRelevantScenes respects episode and character metadata filters', () => {
  const state = createDemoStoreState();
  const results = retrieveRelevantScenes(state.scenes, 'Red Keycard vault', {
    episodeFilter: 3,
    characterFilter: 'Elena',
    topK: 5,
  });

  assert.ok(results.length >= 1);
  assert.equal(results[0].scene.episodeNumber, 3);
  assert.ok(results[0].scene.characters.includes('Elena'));
});

test('cosineSimilarity computes exact vector angle', () => {
  assert.equal(cosineSimilarity([1, 0], [1, 0]), 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  assert.equal(cosineSimilarity([1, 0], []), 0);
});

test('calculateContinuityHealthScore decreases with active issues and improves when resolved', () => {
  const state = createDemoStoreState();
  const before = calculateContinuityHealthScore(state.issues, state.scenes.length);
  assert.ok(before.score < 100);
  assert.equal(before.activeIssues, state.issues.length);

  const resolvedIssues = state.issues.map((iss, idx) =>
    idx < 3 ? { ...iss, status: 'Accepted' as const } : iss
  );
  const after = calculateContinuityHealthScore(resolvedIssues, state.scenes.length);
  assert.ok(after.score > before.score);
  assert.equal(after.resolvedOrIntentional, 3);
});

test('detectDuplicateScenes finds near-identical scenes', () => {
  const state = createDemoStoreState();
  const copy = { ...state.scenes[0], id: 'dup-scene-copy' };
  const dups = detectDuplicateScenes([state.scenes[0], state.scenes[1], copy]);
  assert.equal(dups.length, 1);
  assert.equal(dups[0].similarity, 1);
});

test('buildCharacterProfiles discovers Maya Vance and links contradictions', () => {
  const state = createDemoStoreState();
  const profiles = buildCharacterProfiles(state.scenes, state.issues);
  const maya = profiles.find((p) => p.name === 'Maya');
  assert.ok(maya);
  assert.ok(maya.episodes.length >= 5);
  assert.ok(maya.issueIds.includes('ISSUE-001'));
  assert.ok(maya.issueIds.includes('ISSUE-005'));
});
