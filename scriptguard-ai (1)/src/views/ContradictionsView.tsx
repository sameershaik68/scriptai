import { useMemo, useState } from 'react';
import { ArrowRight, Code2, ExternalLink } from 'lucide-react';
import type { ContradictionIssue, IssueCategory, IssueSeverity } from '../shared/types';
import { SeverityText, StatusText } from '../components/UiPrimitives';

interface ContradictionsViewProps {
  issues: ContradictionIssue[];
  selectedIssueId: string | null;
  onSelectIssue: (id: string) => void;
  onOpenCorrectionStudio: (issueId: string) => void;
  onJumpToScene: (sceneId: string) => void;
}

const CATEGORIES: Array<'All' | IssueCategory> = [
  'All',
  'Character Consistency',
  'Object Continuity',
  'Dialogue Consistency',
  'Timeline Consistency',
  'Location Consistency',
  'Storyline Consistency',
];

export function ContradictionsView({
  issues,
  selectedIssueId,
  onSelectIssue,
  onOpenCorrectionStudio,
  onJumpToScene,
}: ContradictionsViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'All' | IssueCategory>('All');
  const [severityFilter, setSeverityFilter] = useState<'All' | IssueSeverity>('All');
  const [search, setSearch] = useState('');
  const [showJson, setShowJson] = useState(false);

  const filtered = useMemo(() => {
    return issues.filter((iss) => {
      if (categoryFilter !== 'All' && iss.category !== categoryFilter) return false;
      if (severityFilter !== 'All' && iss.severity !== severityFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          iss.issue_id.toLowerCase().includes(q) ||
          iss.description.toLowerCase().includes(q) ||
          iss.scene_a.evidence.toLowerCase().includes(q) ||
          iss.scene_b.evidence.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [issues, categoryFilter, severityFilter, search]);

  const active =
    filtered.find((i) => i.issue_id === selectedIssueId) ||
    issues.find((i) => i.issue_id === selectedIssueId) ||
    filtered[0] ||
    null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Contradiction Detection
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Side-by-side cross-episode evidence comparison grounded in verbatim script excerpts.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowJson((v) => !v)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          <Code2 className="h-3.5 w-3.5" />
          {showJson ? 'Visual View' : 'Inspect JSON'}
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search issue ID, quote, or summary..."
          className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
        />
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'All' | IssueCategory)}
          aria-label="Filter by category"
          className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-3 py-2 text-sm text-slate-900 dark:text-white"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c === 'All' ? 'All Categories' : c}
            </option>
          ))}
        </select>
        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value as 'All' | IssueSeverity)}
          aria-label="Filter by severity"
          className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-3 py-2 text-sm text-slate-900 dark:text-white"
        >
          <option value="All">All Severities</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>
      </div>

      {issues.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-10 text-center text-sm text-slate-500">
          No contradictions detected yet. Run script analysis from Overview or Script Analyzer.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Issue List */}
          <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
            <div className="border-b border-slate-200 dark:border-slate-800 px-4 py-3 text-xs font-medium text-slate-500 dark:text-slate-400">
              {filtered.length} matching issue{filtered.length === 1 ? '' : 's'}
            </div>
            <div className="max-h-[680px] divide-y divide-slate-200/60 dark:divide-slate-800/60 overflow-y-auto">
              {filtered.map((iss) => {
                const selected = active?.issue_id === iss.issue_id;
                return (
                  <button
                    key={iss.issue_id}
                    type="button"
                    onClick={() => onSelectIssue(iss.issue_id)}
                    className={`w-full px-4 py-3.5 text-left transition-colors ${
                      selected
                        ? 'bg-blue-600/10'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {iss.issue_id}
                      </span>
                      <SeverityText severity={iss.severity} />
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs font-medium text-slate-900 dark:text-slate-100">
                      {iss.description}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>{iss.category}</span>
                      <StatusText status={iss.status} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Evidence comparison pane */}
          <div className="lg:col-span-8">
            {active ? (
              showJson ? (
                <pre className="max-h-[680px] overflow-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 p-5 font-mono text-xs leading-relaxed text-blue-100">
                  {JSON.stringify(
                    {
                      issue_id: active.issue_id,
                      category: active.category,
                      severity: active.severity,
                      confidence: active.confidence,
                      description: active.description,
                      scene_a: {
                        episode: active.scene_a.episode,
                        scene: active.scene_a.scene,
                        evidence: active.scene_a.evidence,
                      },
                      scene_b: {
                        episode: active.scene_b.episode,
                        scene: active.scene_b.scene,
                        evidence: active.scene_b.evidence,
                      },
                      reasoning: active.reasoning,
                      recommendation: active.editedSuggestion || active.recommendation,
                      status: active.status,
                    },
                    null,
                    2
                  )}
                </pre>
              ) : (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-6">
                  {/* Issue Header */}
                  <div className="space-y-3 border-b border-slate-200 dark:border-slate-800 pb-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono font-semibold text-slate-900 dark:text-white">
                          {active.issue_id}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{active.category}</span>
                        {active.classification && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{active.classification}</span>
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-4">
                        <SeverityText severity={active.severity} />
                        <StatusText status={active.status} />
                      </div>
                    </div>

                    <h2 className="text-lg font-semibold leading-snug text-slate-900 dark:text-white">
                      {active.description}
                    </h2>

                    {/* Confidence bar */}
                    <div className="flex items-center gap-3 pt-1">
                      <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                        Evidence Confidence
                      </span>
                      <div className="h-1.5 flex-1 max-w-xs overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500"
                          style={{ width: `${Math.round(active.confidence * 100)}%` }}
                        />
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                        {Math.round(active.confidence * 100)}%
                      </span>
                    </div>
                  </div>

                  {/* Side-by-side Scene Evidence */}
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F19] p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                          Scene A · Ep {active.scene_a.episode}, {active.scene_a.scene}
                        </span>
                        {active.scene_a.sceneId && (
                          <button
                            type="button"
                            onClick={() => onJumpToScene(active.scene_a.sceneId)}
                            className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-blue-500"
                          >
                            Source <ExternalLink className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                      <p className="font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                        “{active.scene_a.evidence}”
                      </p>
                    </div>

                    <div className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-rose-600 dark:text-rose-400">
                          Scene B · Ep {active.scene_b.episode}, {active.scene_b.scene}
                        </span>
                        {active.scene_b.sceneId && (
                          <button
                            type="button"
                            onClick={() => onJumpToScene(active.scene_b.sceneId)}
                            className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-rose-500"
                          >
                            Source <ExternalLink className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                      <p className="font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                        “{active.scene_b.evidence}”
                      </p>
                    </div>
                  </div>

                  {/* Reasoning & Recommendation */}
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        AI Reasoning
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                        {active.reasoning}
                      </p>
                    </div>

                    <div className="rounded-lg border border-blue-500/25 bg-blue-500/5 p-4">
                      <h3 className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                        Recommended Correction
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                        {active.editedSuggestion || active.recommendation}
                      </p>
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      onClick={() => onOpenCorrectionStudio(active.issue_id)}
                      className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-500"
                    >
                      Open in AI Correction Studio
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )
            ) : (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 text-center text-sm text-slate-500">
                Select an issue to inspect evidence.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
