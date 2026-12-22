import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Download, Printer } from 'lucide-react';
import type { ProjectDetailResponse } from '../lib/api';
import type { IssueSeverity } from '../shared/types';
import { SeverityText, StatusText } from '../components/UiPrimitives';

interface ReportsViewProps {
  data: ProjectDetailResponse;
}

const SEVERITY_COLORS: Record<string, string> = {
  High: '#E11D48',
  Medium: '#D97706',
  Low: '#3B82F6',
};

export function ReportsView({ data }: ReportsViewProps) {
  const { project, episodes, scenes, issues, characters, health } = data;
  const [episodeFilter, setEpisodeFilter] = useState<string>('all');
  const [severityFilter, setSeverityFilter] = useState<'All' | IssueSeverity>('All');

  const filteredIssues = useMemo(() => {
    return issues.filter((iss) => {
      if (
        episodeFilter !== 'all' &&
        iss.scene_a.episode !== Number(episodeFilter) &&
        iss.scene_b.episode !== Number(episodeFilter)
      ) {
        return false;
      }
      if (severityFilter !== 'All' && iss.severity !== severityFilter) return false;
      return true;
    });
  }, [issues, episodeFilter, severityFilter]);

  const categoryData = useMemo(() => {
    const map = new Map<string, number>();
    for (const iss of filteredIssues) {
      const k = iss.category.replace(' Consistency', '').replace(' Continuity', '');
      map.set(k, (map.get(k) ?? 0) + 1);
    }
    return Array.from(map.entries()).map(([category, count]) => ({ category, count }));
  }, [filteredIssues]);

  const severityData = useMemo(() => {
    const counts = { High: 0, Medium: 0, Low: 0 };
    for (const iss of filteredIssues) counts[iss.severity] += 1;
    return Object.entries(counts)
      .filter(([, value]) => value > 0)
      .map(([name, value]) => ({ name, value }));
  }, [filteredIssues]);

  const charMentions = useMemo(() => {
    return characters.slice(0, 8).map((c) => ({
      name: c.name.split(' ')[0],
      scenes: c.sceneCount,
      dialogue: c.dialogueCount,
    }));
  }, [characters]);

  const handleExportJson = () => {
    const report = {
      generatedAt: new Date().toISOString(),
      project: {
        name: project.name,
        genre: project.genre,
        isDemo: project.isDemo,
        episodesProcessed: episodes.length,
        scenesIndexed: scenes.length,
        charactersDiscovered: characters.length,
      },
      continuityHealth: health,
      filtersApplied: { episode: episodeFilter, severity: severityFilter },
      issues: filteredIssues,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-continuity-report.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Reports &amp; Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Evidence-backed continuity report, category breakdown, and exportable documentation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={episodeFilter}
            onChange={(e) => setEpisodeFilter(e.target.value)}
            aria-label="Filter report by episode"
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 text-xs text-slate-900 dark:text-white"
          >
            <option value="all">All Episodes</option>
            {episodes.map((ep) => (
              <option key={ep.id} value={String(ep.episodeNumber)}>
                Ep {ep.episodeNumber}: {ep.title}
              </option>
            ))}
          </select>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as 'All' | IssueSeverity)}
            aria-label="Filter report by severity"
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 text-xs text-slate-900 dark:text-white"
          >
            <option value="All">All Severities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-medium text-white hover:bg-blue-500 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / PDF
          </button>
        </div>
      </div>

      {/* Executive Summary & Formula Documentation */}
      <section className="print-card rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {project.name} · {project.isDemo ? 'Demo Dataset' : 'Production Analysis'}
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
              Continuity Health Assessment: {health.score}% ({health.label})
            </h2>
            <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Calculation methodology: {health.formulaDescription} This score is a diagnostic index based on detected inconsistencies, not an objective guarantee of overall script quality.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-5 text-right font-mono tabular-nums">
            <div>
              <div className="text-xl font-bold text-slate-900 dark:text-white">
                {episodes.length}
              </div>
              <div className="text-[11px] text-slate-500">Episodes</div>
            </div>
            <div>
              <div className="text-xl font-bold text-slate-900 dark:text-white">
                {scenes.length}
              </div>
              <div className="text-[11px] text-slate-500">Scenes</div>
            </div>
            <div>
              <div className="text-xl font-bold text-slate-900 dark:text-white">
                {filteredIssues.length}
              </div>
              <div className="text-[11px] text-slate-500">Issues</div>
            </div>
          </div>
        </div>
      </section>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="print-card rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
            Severity Distribution
          </h3>
          {severityData.length === 0 ? (
            <div className="flex h-52 items-center justify-center text-xs text-slate-500">
              No matching issues.
            </div>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={severityData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={4}
                  >
                    {severityData.map((entry) => (
                      <Cell key={entry.name} fill={SEVERITY_COLORS[entry.name] || '#64748B'} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      border: '1px solid rgba(148,163,184,0.2)',
                      borderRadius: 8,
                      color: '#F8FAFC',
                      fontSize: 12,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="mt-2 flex justify-center gap-4 text-xs text-slate-600 dark:text-slate-400">
            {severityData.map((d) => (
              <span key={d.name} className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: SEVERITY_COLORS[d.name] }}
                />
                {d.name}: {d.value}
              </span>
            ))}
          </div>
        </div>

        <div className="print-card rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
            Category Breakdown
          </h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData} margin={{ top: 6, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                <XAxis dataKey="category" tick={{ fontSize: 10, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    border: '1px solid rgba(148,163,184,0.2)',
                    borderRadius: 8,
                    color: '#F8FAFC',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" fill="#7C3AED" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="print-card rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
            Character Scene Presence
          </h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charMentions} margin={{ top: 6, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    border: '1px solid rgba(148,163,184,0.2)',
                    borderRadius: 8,
                    color: '#F8FAFC',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="scenes" fill="#3B82F6" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Detailed Evidence Appendix */}
      <section className="print-card rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Evidence &amp; Recommendations Register
          </h3>
        </div>
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {filteredIssues.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500">No issues match the selected filters.</p>
          ) : (
            filteredIssues.map((iss) => (
              <div key={iss.issue_id} className="p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      {iss.issue_id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-600 dark:text-slate-400">{iss.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      Ep {iss.scene_a.episode}/{iss.scene_a.scene} vs Ep {iss.scene_b.episode}/{iss.scene_b.scene}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <SeverityText severity={iss.severity} />
                    <StatusText status={iss.status} />
                  </div>
                </div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {iss.description}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  <strong className="font-semibold text-slate-700 dark:text-slate-200">
                    Recommendation:
                  </strong>{' '}
                  {iss.editedSuggestion || iss.recommendation}
                </p>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
