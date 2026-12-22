import { useMemo, useState } from 'react';
import { ZoomIn, ZoomOut, AlertTriangle, Clock, RotateCcw } from 'lucide-react';
import type { ContradictionIssue, EpisodeRecord, SceneRecord } from '../shared/types';

interface TimelineViewProps {
  episodes: EpisodeRecord[];
  scenes: SceneRecord[];
  issues: ContradictionIssue[];
  onJumpToScene: (sceneId: string) => void;
  onOpenIssue: (issueId: string) => void;
}

export function TimelineView({
  episodes,
  scenes,
  issues,
  onJumpToScene,
  onOpenIssue,
}: TimelineViewProps) {
  const [zoom, setZoom] = useState(1);
  const [episodeFilter, setEpisodeFilter] = useState<string>('all');
  const [onlyConflictsOrFlashbacks, setOnlyConflictsOrFlashbacks] = useState(false);

  const timelineIssues = useMemo(
    () =>
      issues.filter(
        (i) =>
          i.category === 'Timeline Consistency' ||
          i.category === 'Character Consistency' ||
          i.category === 'Location Consistency'
      ),
    [issues]
  );

  const conflictSceneIds = useMemo(() => {
    const map = new Map<string, ContradictionIssue[]>();
    for (const iss of issues) {
      if (iss.scene_a.sceneId) {
        map.set(iss.scene_a.sceneId, [...(map.get(iss.scene_a.sceneId) ?? []), iss]);
      }
      if (iss.scene_b.sceneId) {
        map.set(iss.scene_b.sceneId, [...(map.get(iss.scene_b.sceneId) ?? []), iss]);
      }
    }
    return map;
  }, [issues]);

  const filteredScenes = useMemo(() => {
    return [...scenes]
      .sort((a, b) => a.episodeNumber - b.episodeNumber || a.sceneNumber - b.sceneNumber)
      .filter((sc) => {
        if (episodeFilter !== 'all' && sc.episodeNumber !== Number(episodeFilter)) return false;
        if (onlyConflictsOrFlashbacks) {
          return sc.isFlashback || conflictSceneIds.has(sc.id);
        }
        return true;
      });
  }, [scenes, episodeFilter, onlyConflictsOrFlashbacks, conflictSceneIds]);

  const cardWidth = Math.round(240 * zoom);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Timeline Explorer
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Horizontal story chronology with explicit date references, flashback separation, and conflict highlights.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={episodeFilter}
            onChange={(e) => setEpisodeFilter(e.target.value)}
            aria-label="Filter timeline by episode"
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 text-xs text-slate-900 dark:text-white"
          >
            <option value="all">All Episodes</option>
            {episodes.map((ep) => (
              <option key={ep.id} value={String(ep.episodeNumber)}>
                Ep {ep.episodeNumber}: {ep.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setOnlyConflictsOrFlashbacks((v) => !v)}
            className={`h-9 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
              onlyConflictsOrFlashbacks
                ? 'border-blue-500 bg-blue-600/10 text-blue-600 dark:text-blue-400'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300'
            }`}
          >
            Conflicts &amp; Flashbacks Only
          </button>

          <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827]">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out timeline"
              className="p-2 text-slate-600 dark:text-slate-300 hover:text-blue-500"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="px-2 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.45, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in timeline"
              className="p-2 text-slate-600 dark:text-slate-300 hover:text-blue-500"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Horizontal Scrollable Timeline Track */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 overflow-x-auto">
        {filteredScenes.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">
            No scenes match the current timeline filter.
          </p>
        ) : (
          <div className="relative flex gap-4 pb-4 pt-6 min-w-max">
            {/* Horizontal spine line */}
            <div className="pointer-events-none absolute left-0 right-0 top-[46px] h-[2px] bg-gradient-to-r from-blue-500/30 via-blue-500/60 to-violet-500/40" />

            {filteredScenes.map((sc) => {
              const linked = conflictSceneIds.get(sc.id) ?? [];
              const hasTimelineError = linked.some((l) => l.category === 'Timeline Consistency');
              const hasAnyIssue = linked.length > 0;

              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onJumpToScene(sc.id)}
                  style={{ width: `${cardWidth}px` }}
                  className={`group relative flex shrink-0 flex-col rounded-xl border p-4 text-left transition-transform hover:-translate-y-0.5 ${
                    sc.isFlashback
                      ? 'border-violet-500/50 bg-violet-500/5'
                      : hasTimelineError
                      ? 'border-rose-500/60 bg-rose-500/5'
                      : hasAnyIssue
                      ? 'border-amber-500/45 bg-amber-500/5'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0F19]'
                  }`}
                >
                  {/* Node marker */}
                  <span
                    className={`mb-3 inline-flex h-5 w-5 items-center justify-center rounded-full border-2 ${
                      sc.isFlashback
                        ? 'border-violet-500 bg-violet-500/20 text-violet-400'
                        : hasTimelineError
                        ? 'border-rose-500 bg-rose-500/20 text-rose-400'
                        : hasAnyIssue
                        ? 'border-amber-500 bg-amber-500/20 text-amber-400'
                        : 'border-blue-500 bg-blue-500/20 text-blue-400'
                    }`}
                  >
                    {sc.isFlashback ? (
                      <RotateCcw className="h-2.5 w-2.5" />
                    ) : hasAnyIssue ? (
                      <AlertTriangle className="h-2.5 w-2.5" />
                    ) : (
                      <Clock className="h-2.5 w-2.5" />
                    )}
                  </span>

                  <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>
                      Ep {sc.episodeNumber} · {sc.sceneLabel}
                    </span>
                    {sc.isFlashback && (
                      <span className="text-violet-600 dark:text-violet-400">Flashback</span>
                    )}
                  </div>

                  <h3 className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white line-clamp-1">
                    {sc.location}
                  </h3>

                  <p className="mt-1 font-mono text-[11px] text-blue-600 dark:text-blue-400 line-clamp-1">
                    {sc.timelineReferences.length > 0
                      ? sc.timelineReferences.join(' · ')
                      : sc.timeOfDay}
                  </p>

                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {sc.events[0] || sc.rawText.slice(0, 120)}
                  </p>

                  {linked.length > 0 && (
                    <div className="mt-3 border-t border-slate-200/70 dark:border-slate-800 pt-2 text-[11px] font-medium text-rose-600 dark:text-rose-400">
                      {linked.length} conflict{linked.length === 1 ? '' : 's'}:{' '}
                      {linked.map((l) => l.issue_id).join(', ')}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Highlighted Timeline Conflicts Summary */}
      {timelineIssues.length > 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Chronology &amp; Continuity Conflict Pairs
          </h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {timelineIssues.map((iss) => (
              <button
                key={iss.issue_id}
                type="button"
                onClick={() => onOpenIssue(iss.issue_id)}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0F19] p-4 text-left hover:border-blue-500/60 transition-colors"
              >
                <div className="flex items-center justify-between font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>
                    {iss.issue_id} · {iss.category}
                  </span>
                  <span className="text-rose-600 dark:text-rose-400">
                    Ep {iss.scene_a.episode} → Ep {iss.scene_b.episode}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-800 dark:text-slate-200 line-clamp-2">
                  {iss.description}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
