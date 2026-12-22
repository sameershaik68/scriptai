import { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
} from 'recharts';
import { ArrowRight, Play, UploadCloud } from 'lucide-react';
import type { ProjectDetailResponse } from '../lib/api';
import type { NavRoute } from '../shared/types';
import { AnimatedCounter, SeverityText, StatusText } from '../components/UiPrimitives';

interface OverviewViewProps {
  totalProjects: number;
  data: ProjectDetailResponse;
  onNavigate: (route: NavRoute) => void;
  onOpenIssue: (issueId: string) => void;
  onRunAnalysis: (mode: 'demo' | 'gemini') => void;
  analyzing: boolean;
}

export function OverviewView({
  totalProjects,
  data,
  onNavigate,
  onOpenIssue,
  onRunAnalysis,
  analyzing,
}: OverviewViewProps) {
  const { project, episodes, scenes, issues, characters, health } = data;

  const categoryData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const iss of issues) {
      const short = iss.category.replace(' Consistency', '').replace(' Continuity', '');
      counts.set(short, (counts.get(short) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, count]) => ({ name, count }));
  }, [issues]);

  const episodeTrendData = useMemo(() => {
    return episodes.map((ep) => {
      const sceneCount = scenes.filter((s) => s.episodeNumber === ep.episodeNumber).length;
      const issueCount = issues.filter(
        (i) => i.scene_a.episode === ep.episodeNumber || i.scene_b.episode === ep.episodeNumber
      ).length;
      return {
        episode: `Ep ${ep.episodeNumber}`,
        scenes: sceneCount,
        issues: issueCount,
      };
    });
  }, [episodes, scenes, issues]);

  const stats = [
    { label: 'Projects', value: totalProjects, suffix: '' },
    { label: 'Episodes Analyzed', value: episodes.length, suffix: '' },
    { label: 'Scenes Processed', value: scenes.length, suffix: '' },
    { label: 'Characters Found', value: characters.length, suffix: '' },
    { label: 'Contradictions', value: issues.length, suffix: '' },
    { label: 'Continuity Health', value: health.score, suffix: '%' },
  ];

  return (
    <div className="space-y-8">
      {/* Header banner with focal project anchor */}
      <section className="flex flex-col gap-6 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{project.genre}</span>
            <span aria-hidden="true">·</span>
            <span>{project.isDemo ? 'Demo Dataset' : 'Workspace Project'}</span>
            {project.lastAnalyzedAt && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Last analyzed {new Date(project.lastAnalyzedAt).toLocaleDateString()}
                </span>
              </>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            {project.name}
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {project.description || 'Upload multi-episode scripts to map characters, timelines, and narrative contradictions.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {project.isDemo ? (
            <button
              type="button"
              disabled={analyzing}
              onClick={() => onRunAnalysis('demo')}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-500 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Play className="h-4 w-4" />
              Run Demo Analysis
            </button>
          ) : (
            <button
              type="button"
              disabled={analyzing || scenes.length === 0}
              onClick={() => onRunAnalysis('gemini')}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-500 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Play className="h-4 w-4" />
              Run AI Analysis
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-4 text-sm font-medium text-slate-800 dark:text-slate-100 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <UploadCloud className="h-4 w-4" />
            Upload Scripts
          </button>
        </div>
      </section>

      {/* 6 KPI Stat Strip (flat single elevation, hairline borders, tabular numerals) */}
      <section aria-label="Project metrics" className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {stats.map((item) => (
          <div
            key={item.label}
            className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-4"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap truncate">
              {item.label}
            </p>
            <p
              className={`mt-2 font-display text-2xl font-bold tracking-tight ${
                item.label === 'Continuity Health'
                  ? health.score >= 80
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : health.score >= 60
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              <AnimatedCounter value={item.value} suffix={item.suffix} />
            </p>
          </div>
        ))}
      </section>

      {/* Analytics charts row */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Issues by Category
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Distribution of flagged continuity items across dimensions
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              Full report
            </button>
          </div>
          {categoryData.length === 0 ? (
            <div className="flex h-60 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              Run an analysis to populate category metrics.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      border: '1px solid rgba(148,163,184,0.2)',
                      borderRadius: 8,
                      color: '#F8FAFC',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="count" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Episode Scene &amp; Conflict Density
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Indexed scenes vs. referenced conflicts per episode
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('timeline')}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              Timeline
            </button>
          </div>
          {episodeTrendData.length === 0 ? (
            <div className="flex h-60 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              Upload episode scripts to visualize coverage.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={episodeTrendData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="sgScenes" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="sgIssues" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.38} />
                      <stop offset="95%" stopColor="#7C3AED" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                  <XAxis dataKey="episode" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      border: '1px solid rgba(148,163,184,0.2)',
                      borderRadius: 8,
                      color: '#F8FAFC',
                      fontSize: 12,
                    }}
                  />
                  <Area type="monotone" dataKey="scenes" stroke="#3B82F6" fill="url(#sgScenes)" strokeWidth={2} />
                  <Area type="monotone" dataKey="issues" stroke="#7C3AED" fill="url(#sgIssues)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Flagged Contradictions Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800/80 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Priority Contradictions
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any row to compare conflicting scenes side by side
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('contradictions')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
          >
            Inspect all {issues.length}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {issues.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No contradictions recorded yet. Run script analysis to scan episodes.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800/80 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="px-5 py-3">Issue</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Scenes</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3 text-right">Confidence</th>
                  <th className="px-5 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/60">
                {issues.slice(0, 6).map((iss) => (
                  <tr
                    key={iss.issue_id}
                    onClick={() => onOpenIssue(iss.issue_id)}
                    className="cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        {iss.issue_id}
                      </div>
                      <div className="mt-0.5 max-w-md truncate font-medium text-slate-900 dark:text-slate-100">
                        {iss.description}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {iss.category}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                      Ep {iss.scene_a.episode} vs Ep {iss.scene_b.episode}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <SeverityText severity={iss.severity} />
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                      {Math.round(iss.confidence * 100)}%
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <StatusText status={iss.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
