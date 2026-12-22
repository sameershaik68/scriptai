import { useEffect, useMemo, useState } from 'react';
import { Play, MapPin, Calendar, Users, Package, RotateCcw } from 'lucide-react';
import type { EpisodeRecord, ProjectRecord, SceneRecord } from '../shared/types';
import { AiScanningOverlay } from '../components/UiPrimitives';

interface AnalyzerViewProps {
  project: ProjectRecord;
  episodes: EpisodeRecord[];
  scenes: SceneRecord[];
  selectedSceneId: string | null;
  onSelectScene: (id: string) => void;
  onRunAnalysis: (mode: 'demo' | 'gemini') => void;
  analyzing: boolean;
  analysisError: string | null;
}

export function AnalyzerView({
  project,
  episodes,
  scenes,
  selectedSceneId,
  onSelectScene,
  onRunAnalysis,
  analyzing,
  analysisError,
}: AnalyzerViewProps) {
  const [episodeFilter, setEpisodeFilter] = useState<string>('all');
  const [characterFilter, setCharacterFilter] = useState<string>('all');
  const [searchText, setSearchText] = useState('');

  const allCharacters = useMemo(() => {
    const s = new Set<string>();
    scenes.forEach((sc) => sc.characters.forEach((c) => s.add(c)));
    return Array.from(s).sort();
  }, [scenes]);

  const filteredScenes = useMemo(() => {
    return scenes.filter((sc) => {
      if (episodeFilter !== 'all' && sc.episodeNumber !== Number(episodeFilter)) return false;
      if (characterFilter !== 'all' && !sc.characters.includes(characterFilter)) return false;
      if (searchText.trim()) {
        const q = searchText.toLowerCase();
        return (
          sc.heading.toLowerCase().includes(q) ||
          sc.rawText.toLowerCase().includes(q) ||
          sc.location.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [scenes, episodeFilter, characterFilter, searchText]);

  const activeScene =
    filteredScenes.find((s) => s.id === selectedSceneId) ||
    scenes.find((s) => s.id === selectedSceneId) ||
    filteredScenes[0] ||
    null;

  useEffect(() => {
    if (activeScene && activeScene.id !== selectedSceneId) {
      onSelectScene(activeScene.id);
    }
  }, [activeScene, selectedSceneId, onSelectScene]);

  if (analyzing) {
    return (
      <div className="py-12">
        <AiScanningOverlay
          title="Analyzing Multi-Episode Continuity"
          stage={`Scanning ${scenes.length} indexed scenes across ${episodes.length} episodes for contradictions...`}
          steps={[
            'Retrieve cross-episode scene pairs',
            'Compare character age, identity, and family facts',
            'Verify object ownership and physical state',
            'Audit timeline chronology (preserving flashbacks)',
            'Generate structured evidence-backed JSON report',
          ]}
          activeIndex={3}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Script Analyzer
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Inspect parsed scene boundaries, extracted metadata, dialogue blocks, and timeline references.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {project.isDemo && (
            <button
              type="button"
              onClick={() => onRunAnalysis('demo')}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-medium text-white hover:bg-blue-500 whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5" />
              Run Demo Analysis
            </button>
          )}
          <button
            type="button"
            disabled={scenes.length === 0}
            onClick={() => onRunAnalysis('gemini')}
            className={`inline-flex h-10 items-center gap-2 rounded-lg px-4 text-xs font-medium whitespace-nowrap shrink-0 disabled:opacity-60 ${
              project.isDemo
                ? 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                : 'bg-blue-600 text-white hover:bg-blue-500'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Run Live AI Scan
          </button>
        </div>
      </div>

      {analysisError && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
          {analysisError}
        </div>
      )}

      {/* Filter toolbar */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <input
          type="text"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Filter scene heading or dialogue..."
          className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
        />
        <select
          value={episodeFilter}
          onChange={(e) => setEpisodeFilter(e.target.value)}
          aria-label="Filter by episode"
          className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-3 py-2 text-sm text-slate-900 dark:text-white"
        >
          <option value="all">All Episodes</option>
          {episodes.map((ep) => (
            <option key={ep.id} value={String(ep.episodeNumber)}>
              Episode {ep.episodeNumber}: {ep.title}
            </option>
          ))}
        </select>
        <select
          value={characterFilter}
          onChange={(e) => setCharacterFilter(e.target.value)}
          aria-label="Filter by character"
          className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-3 py-2 text-sm text-slate-900 dark:text-white"
        >
          <option value="all">All Characters</option>
          {allCharacters.map((ch) => (
            <option key={ch} value={ch}>
              {ch}
            </option>
          ))}
        </select>
      </div>

      {scenes.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          No scenes indexed yet. Upload episode scripts in the Script Upload section first.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Scene index list */}
          <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
            <div className="border-b border-slate-200 dark:border-slate-800 px-4 py-3 text-xs font-medium text-slate-500 dark:text-slate-400">
              {filteredScenes.length} matching scene{filteredScenes.length === 1 ? '' : 's'}
            </div>
            <div className="max-h-[600px] divide-y divide-slate-200/60 dark:divide-slate-800/60 overflow-y-auto">
              {filteredScenes.map((sc) => {
                const selected = activeScene?.id === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => onSelectScene(sc.id)}
                    className={`w-full px-4 py-3 text-left transition-colors ${
                      selected
                        ? 'bg-blue-600/10 text-blue-700 dark:text-blue-300'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold tabular-nums">
                        Ep {sc.episodeNumber} · {sc.sceneLabel}
                      </span>
                      {sc.isFlashback && (
                        <span className="font-mono text-[10px] text-violet-600 dark:text-violet-400">
                          Flashback
                        </span>
                      )}
                    </div>
                    <p className="mt-1 truncate text-xs font-medium text-slate-800 dark:text-slate-200">
                      {sc.location}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {sc.characters.join(', ') || 'No dialogue detected'}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Scene Inspector */}
          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-6">
            {activeScene ? (
              <>
                <div className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono tabular-nums">
                      Season {activeScene.season} · Episode {activeScene.episodeNumber} ({activeScene.episodeTitle})
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{activeScene.sourceFile}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Lines {activeScene.lineStart}–{activeScene.lineEnd}
                    </span>
                    {activeScene.isFlashback && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-violet-600 dark:text-violet-400">
                          Flashback Scene (excluded from auto chronology flags)
                        </span>
                      </>
                    )}
                  </div>
                  <h2 className="font-mono text-base font-semibold text-slate-900 dark:text-white">
                    {activeScene.heading}
                  </h2>
                </div>

                {/* Extracted metadata grid */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <MapPin className="h-3.5 w-3.5" /> Location &amp; Time
                    </div>
                    <p className="text-sm text-slate-800 dark:text-slate-200">
                      {activeScene.location} · {activeScene.timeOfDay}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <Calendar className="h-3.5 w-3.5" /> Timeline References
                    </div>
                    <p className="text-sm text-slate-800 dark:text-slate-200">
                      {activeScene.timelineReferences.length > 0
                        ? activeScene.timelineReferences.join(' · ')
                        : 'No explicit date tokens'}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <Users className="h-3.5 w-3.5" /> Characters
                    </div>
                    <p className="text-sm text-slate-800 dark:text-slate-200">
                      {activeScene.characters.join(', ') || 'None detected'}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <Package className="h-3.5 w-3.5" /> Objects / Props
                    </div>
                    <p className="text-sm text-slate-800 dark:text-slate-200">
                      {activeScene.objects.join(', ') || 'None detected'}
                    </p>
                  </div>
                </div>

                {/* Screenplay text block */}
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Source Script Excerpt
                  </h3>
                  <pre className="whitespace-pre-wrap rounded-lg bg-slate-50 dark:bg-[#0B0F19] p-4 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800/80">
                    {activeScene.rawText}
                  </pre>
                </div>

                {activeScene.events.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Extracted Narrative Events
                    </h3>
                    <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                      {activeScene.events.map((ev, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="font-mono text-blue-500">{idx + 1}.</span>
                          <span>{ev}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-slate-500">Select a scene to inspect.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
