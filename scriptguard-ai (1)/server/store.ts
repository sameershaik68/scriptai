import fs from 'node:fs';
import path from 'node:path';
import { createDemoStoreState, DEFAULT_SETTINGS } from '../src/shared/sampleProject';
import type { StoreState } from '../src/shared/types';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

function ensureSafeStorePath(targetPath: string): string {
  const resolvedBase = path.resolve(DATA_DIR);
  const resolvedTarget = path.resolve(targetPath);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    throw new Error('Unsafe store file path detected.');
  }
  return resolvedTarget;
}

let cachedStore: StoreState | null = null;

export function loadStore(): StoreState {
  if (cachedStore) return cachedStore;
  const safePath = ensureSafeStorePath(STORE_PATH);

  try {
    if (fs.existsSync(safePath)) {
      const raw = fs.readFileSync(safePath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<StoreState>;
      if (parsed && Array.isArray(parsed.projects)) {
        cachedStore = {
          projects: parsed.projects,
          episodes: Array.isArray(parsed.episodes) ? parsed.episodes : [],
          scenes: Array.isArray(parsed.scenes) ? parsed.scenes : [],
          issues: Array.isArray(parsed.issues) ? parsed.issues : [],
          correctionHistory: Array.isArray(parsed.correctionHistory)
            ? parsed.correctionHistory
            : [],
          chatMessages: Array.isArray(parsed.chatMessages) ? parsed.chatMessages : [],
          settings: {
            ...DEFAULT_SETTINGS,
            ...(parsed.settings ?? {}),
          },
        };
        return cachedStore;
      }
    }
  } catch (err) {
    console.error('[Store] Failed to read store.json, reseeding demo data:', err);
  }

  cachedStore = createDemoStoreState();
  saveStore(cachedStore);
  return cachedStore;
}

export function saveStore(state: StoreState): void {
  const safePath = ensureSafeStorePath(STORE_PATH);
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = ensureSafeStorePath(path.join(DATA_DIR, 'store.tmp.json'));
  fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf-8');
  fs.renameSync(tmpPath, safePath);
  cachedStore = state;
}

export function resetDemoStore(): StoreState {
  const fresh = createDemoStoreState();
  saveStore(fresh);
  return fresh;
}
