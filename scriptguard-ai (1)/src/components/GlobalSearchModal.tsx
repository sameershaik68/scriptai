import { useEffect, useState } from 'react';
import { FileText, Search, X, AlertTriangle, Users } from 'lucide-react';
import { api } from '../lib/api';
import type { CharacterProfile, ContradictionIssue, RetrievalResult } from '../shared/types';
import { SeverityText } from './UiPrimitives';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  projectId: string | null;
  issues: ContradictionIssue[];
  characters: CharacterProfile[];
  onJumpToScene: (sceneId: string) => void;
  onJumpToIssue: (issueId: string) => void;
  onJumpToCharacter: (name: string) => void;
}

export function GlobalSearchModal({
  open,
  onClose,
  projectId,
  issues,
  characters,
  onJumpToScene,
  onJumpToIssue,
  onJumpToCharacter,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const [sceneResults, setSceneResults] = useState<RetrievalResult[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !projectId || query.trim().length < 2) {
      setSceneResults([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await api.searchScenes(projectId, { query: query.trim(), topK: 5 });
        setSceneResults(res.results);
      } catch {
        setSceneResults([]);
      } finally {
        setSearching(false);
      }
    }, 220);
    return () => window.clearTimeout(timer);
  }, [query, open, projectId]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const matchedIssues = q
    ? issues
        .filter(
          (i) =>
            i.issue_id.toLowerCase().includes(q) ||
            i.description.toLowerCase().includes(q) ||
            i.category.toLowerCase().includes(q)
        )
        .slice(0, 4)
    : [];

  const matchedCharacters = q
    ? characters.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 4)
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/65 p-4 pt-16 sm:pt-24 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Global Script Search"
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] shadow-2xl">
        <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 px-4 py-3">
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search scenes, dialogue, objects, characters, or issue IDs..."
            className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-4 space-y-5">
          {!q && (
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Try searching for <span className="font-mono text-blue-500">Red Keycard</span>,{' '}
              <span className="font-mono text-blue-500">father</span>,{' '}
              <span className="font-mono text-blue-500">October 14</span>, or{' '}
              <span className="font-mono text-blue-500">Maya</span>.
            </p>
          )}

          {searching && (
            <p className="text-xs text-slate-500 dark:text-slate-400">Retrieving matching scenes...</p>
          )}

          {matchedIssues.length > 0 && (
            <div>
              <h4 className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Detected Contradictions
              </h4>
              <div className="space-y-1">
                {matchedIssues.map((iss) => (
                  <button
                    key={iss.issue_id}
                    type="button"
                    onClick={() => {
                      onJumpToIssue(iss.issue_id);
                      onClose();
                    }}
                    className="flex w-full items-start gap-3 rounded-lg p-2.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800/70"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 text-rose-500 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
                          {iss.issue_id} · {iss.category}
                        </span>
                        <SeverityText severity={iss.severity} />
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                        {iss.description}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedCharacters.length > 0 && (
            <div>
              <h4 className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Characters
              </h4>
              <div className="space-y-1">
                {matchedCharacters.map((ch) => (
                  <button
                    key={ch.name}
                    type="button"
                    onClick={() => {
                      onJumpToCharacter(ch.name);
                      onClose();
                    }}
                    className="flex w-full items-center gap-3 rounded-lg p-2.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800/70"
                  >
                    <Users className="h-4 w-4 text-violet-500 shrink-0" />
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {ch.name}
                    </span>
                    <span className="ml-auto font-mono text-xs text-slate-500 tabular-nums">
                      {ch.sceneCount} scenes
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {sceneResults.length > 0 && (
            <div>
              <h4 className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Retrieved Scenes (RAG Index)
              </h4>
              <div className="space-y-1">
                {sceneResults.map((res) => (
                  <button
                    key={res.scene.id}
                    type="button"
                    onClick={() => {
                      onJumpToScene(res.scene.id);
                      onClose();
                    }}
                    className="flex w-full items-start gap-3 rounded-lg p-2.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800/70"
                  >
                    <FileText className="mt-0.5 h-4 w-4 text-blue-500 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          Episode {res.scene.episodeNumber} · {res.scene.sceneLabel}
                        </span>
                        <span className="font-mono text-[11px] text-blue-600 dark:text-blue-400 tabular-nums">
                          Score {(res.score * 100).toFixed(0)}%
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                        {res.scene.heading}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {q.length >= 2 &&
            !searching &&
            sceneResults.length === 0 &&
            matchedIssues.length === 0 &&
            matchedCharacters.length === 0 && (
              <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No matching scenes, characters, or issues found for “{query}”.
              </p>
            )}
        </div>
      </div>
    </div>
  );
}
