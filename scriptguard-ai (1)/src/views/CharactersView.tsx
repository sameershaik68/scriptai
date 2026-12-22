import { useMemo, useState } from 'react';
import { MessageSquare, Search, AlertTriangle } from 'lucide-react';
import { api } from '../lib/api';
import type { CharacterProfile, ContradictionIssue, RetrievalResult } from '../shared/types';

interface CharactersViewProps {
  projectId: string;
  characters: CharacterProfile[];
  issues: ContradictionIssue[];
  initialCharacterName?: string | null;
  onJumpToScene: (sceneId: string) => void;
  onOpenIssue: (issueId: string) => void;
}

export function CharactersView({
  projectId,
  characters,
  issues,
  initialCharacterName,
  onJumpToScene,
  onOpenIssue,
}: CharactersViewProps) {
  const [selectedName, setSelectedName] = useState<string>(
    initialCharacterName || characters[0]?.name || ''
  );
  const [qaResults, setQaResults] = useState<RetrievalResult[] | null>(null);
  const [qaQuestion, setQaQuestion] = useState<string | null>(null);
  const [qaLoading, setQaLoading] = useState(false);

  const active =
    characters.find((c) => c.name === selectedName) || characters[0] || null;

  // Radial SVG positions for relationship graph
  const graphNodes = useMemo(() => {
    if (!active) return [];
    const rels = active.relationships;
    const cx = 180;
    const cy = 120;
    const rx = 122;
    const ry = 82;
    return rels.map((rel, idx) => {
      const angle = (idx / Math.max(1, rels.length)) * Math.PI * 2 - Math.PI / 2;
      return {
        ...rel,
        x: cx + Math.cos(angle) * rx,
        y: cy + Math.sin(angle) * ry,
      };
    });
  }, [active]);

  const askQuickFact = async (question: string) => {
    if (!active) return;
    setQaQuestion(question);
    setQaLoading(true);
    try {
      const res = await api.searchScenes(projectId, {
        query: `${active.name} ${question}`,
        characterFilter: active.name,
        topK: 4,
      });
      setQaResults(res.results);
    } catch {
      setQaResults([]);
    } finally {
      setQaLoading(false);
    }
  };

  if (characters.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Character Intelligence
        </h1>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-10 text-center text-sm text-slate-500">
          No characters discovered yet. Upload and process a script to extract character profiles.
        </div>
      </div>
    );
  }

  const linkedIssues = active
    ? issues.filter((i) => active.issueIds.includes(i.issue_id))
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Character Intelligence
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Auto-discovered character arcs, appearances, relationship links, facts, and contradictions.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Character roster */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="border-b border-slate-200 dark:border-slate-800 px-4 py-3 text-xs font-medium text-slate-500 dark:text-slate-400">
            {characters.length} discovered character{characters.length === 1 ? '' : 's'}
          </div>
          <div className="divide-y divide-slate-200/70 dark:divide-slate-800/60 max-h-[640px] overflow-y-auto">
            {characters.map((ch) => {
              const isSelected = active?.name === ch.name;
              return (
                <button
                  key={ch.name}
                  type="button"
                  onClick={() => {
                    setSelectedName(ch.name);
                    setQaResults(null);
                    setQaQuestion(null);
                  }}
                  className={`w-full px-4 py-3.5 text-left transition-colors ${
                    isSelected
                      ? 'bg-blue-600/10 text-blue-700 dark:text-blue-300'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {ch.name}
                    </span>
                    {ch.issueIds.length > 0 && (
                      <span className="font-mono text-xs text-rose-600 dark:text-rose-400 tabular-nums">
                        {ch.issueIds.length} issue{ch.issueIds.length === 1 ? '' : 's'}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-2 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>Ep {ch.episodes.join(', ')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ch.dialogueCount} lines</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Character detail dossier */}
        {active && (
          <div className="lg:col-span-8 space-y-6">
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    {active.name}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    {active.background}
                  </p>
                </div>
                <div className="text-right font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums space-y-0.5">
                  <div>
                    First: Ep {active.firstAppearance.episode}, {active.firstAppearance.sceneLabel}
                  </div>
                  <div>
                    Last: Ep {active.lastAppearance.episode}, {active.lastAppearance.sceneLabel}
                  </div>
                </div>
              </div>

              {/* Interactive Character Relationship Graph */}
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 items-center">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F19] p-3">
                  <div className="mb-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                    Relationship Map (click a node)
                  </div>
                  <svg viewBox="0 0 360 240" className="h-52 w-full">
                    {graphNodes.map((n) => (
                      <line
                        key={`edge-${n.target}`}
                        x1={180}
                        y1={120}
                        x2={n.x}
                        y2={n.y}
                        stroke="rgba(59,130,246,0.45)"
                        strokeWidth={Math.min(3.5, 1 + n.sharedScenes * 0.5)}
                      />
                    ))}
                    <circle cx={180} cy={120} r={24} fill="#2563EB" />
                    <text
                      x={180}
                      y={124}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="600"
                      fill="#FFFFFF"
                    >
                      {active.name.split(' ')[0]}
                    </text>

                    {graphNodes.map((n) => (
                      <g
                        key={n.target}
                        onClick={() => {
                          setSelectedName(n.target);
                          setQaResults(null);
                        }}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={n.x}
                          cy={n.y}
                          r={18}
                          className="fill-slate-800 dark:fill-slate-800 stroke-violet-500/80"
                          strokeWidth="1.5"
                        />
                        <text
                          x={n.x}
                          y={n.y + 3}
                          textAnchor="middle"
                          fontSize="9"
                          fill="#E2E8F0"
                        >
                          {n.target.split(' ')[0]}
                        </text>
                      </g>
                    ))}
                  </svg>
                </div>

                {/* Quick Evidence-Based Queries */}
                <div className="space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <Search className="h-3.5 w-3.5 text-blue-500" />
                    Evidence-Grounded Fact Lookup
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      'age years old',
                      'father mother brother family',
                      'observatory vault keycard',
                      'background history',
                    ].map((prompt, idx) => {
                      const labels = [
                        'Check stated age',
                        'Family mentions',
                        'Key events & props',
                        'Background details',
                      ];
                      return (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => askQuickFact(prompt)}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-500/60 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                        >
                          {labels[idx]}
                        </button>
                      );
                    })}
                  </div>

                  {qaLoading && (
                    <p className="text-xs text-slate-500">Retrieving matching evidence...</p>
                  )}

                  {qaResults && !qaLoading && (
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F19] p-3 space-y-2 max-h-40 overflow-y-auto">
                      <p className="text-[11px] font-medium text-slate-500">
                        Retrieved sources for “{qaQuestion}”
                      </p>
                      {qaResults.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          Insufficient script evidence to determine this.
                        </p>
                      ) : (
                        qaResults.map((res) => (
                          <button
                            key={res.scene.id}
                            type="button"
                            onClick={() => onJumpToScene(res.scene.id)}
                            className="block w-full text-left text-xs hover:text-blue-500"
                          >
                            <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                              Ep {res.scene.episodeNumber}, {res.scene.sceneLabel}:
                            </span>{' '}
                            <span className="text-slate-600 dark:text-slate-300 line-clamp-2">
                              {res.scene.rawText.slice(0, 150)}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Linked Issues */}
              {linkedIssues.length > 0 && (
                <div className="space-y-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Potential Inconsistencies Involving {active.name}
                  </h3>
                  <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70 rounded-lg border border-rose-500/25 bg-rose-500/5">
                    {linkedIssues.map((iss) => (
                      <button
                        key={iss.issue_id}
                        type="button"
                        onClick={() => onOpenIssue(iss.issue_id)}
                        className="flex w-full items-start justify-between gap-3 px-4 py-2.5 text-left text-xs hover:bg-rose-500/10"
                      >
                        <div>
                          <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                            {iss.issue_id}
                          </span>{' '}
                          <span className="text-slate-700 dark:text-slate-200">
                            {iss.description}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-slate-500">
                          {iss.severity}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Known Facts & Dialogue History */}
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Extracted Factual Claims
                  </h3>
                  {active.knownFacts.length === 0 ? (
                    <p className="text-xs text-slate-500">No explicit biographical claims extracted.</p>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {active.knownFacts.map((f, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => onJumpToScene(f.sceneId)}
                          className="block w-full rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 text-left text-xs hover:border-blue-500/50"
                        >
                          <div className="font-mono text-[11px] text-blue-600 dark:text-blue-400">
                            Episode {f.episode} · {f.sceneLabel}
                          </div>
                          <p className="mt-1 text-slate-700 dark:text-slate-300">{f.fact}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <MessageSquare className="h-3.5 w-3.5" />
                    Recent Dialogue Samples
                  </h3>
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {active.dialogueHistory.slice(0, 6).map((d, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => onJumpToScene(d.sceneId)}
                        className="block w-full rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 text-left text-xs hover:border-blue-500/50"
                      >
                        <div className="font-mono text-[11px] text-slate-500">
                          Ep {d.episode}, {d.sceneLabel}
                        </div>
                        <p className="mt-1 italic text-slate-700 dark:text-slate-300">
                          “{d.line}”
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
